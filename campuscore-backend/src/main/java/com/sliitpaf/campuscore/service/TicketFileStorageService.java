package com.sliitpaf.campuscore.service;

import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.util.Comparator;
import java.util.Locale;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.Resource;
import org.springframework.core.io.UrlResource;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;
import org.springframework.web.multipart.MultipartFile;

import com.sliitpaf.campuscore.controller.BadRequestException;
import com.sliitpaf.campuscore.domain.Ticket;

import jakarta.annotation.PostConstruct;

@Service
public class TicketFileStorageService {

    @Value("${app.ticket.upload-dir:./data/ticket-uploads}")
    private String uploadDir;

    @Value("${app.ticket.max-attachment-mb:5}")
    private int maxAttachmentMb;

    private Path uploadRootAbsolute;

    @PostConstruct
    void init() throws IOException {
        // Resolve to absolute so cwd changes (IDE vs CLI) do not "lose" uploaded files.
        uploadRootAbsolute = Path.of(uploadDir).toAbsolutePath().normalize();
        if (!Files.exists(uploadRootAbsolute)) {
            Files.createDirectories(uploadRootAbsolute);
        }
    }

    public Ticket.Attachment store(String ticketId, MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new BadRequestException("Empty file");
        }
        long maxBytes = (long) maxAttachmentMb * 1024L * 1024L;
        if (file.getSize() > maxBytes) {
            throw new BadRequestException("File exceeds max size of " + maxAttachmentMb + " MB");
        }
        String orig = StringUtils.cleanPath(Objects.requireNonNullElse(file.getOriginalFilename(), "image"));
        String ext = extractExtension(orig);
        String contentType = normalizeAndValidateImageContentType(file.getContentType(), ext);
        if (contentType == null) {
            throw new BadRequestException("Only image uploads are allowed");
        }
        String id = UUID.randomUUID().toString();
        String stored = id + (ext.isEmpty() ? "" : "." + ext);
        Path dir = uploadRootAbsolute.resolve(ticketId);
        try {
            Files.createDirectories(dir);
            Path target = dir.resolve(stored);
            try (InputStream in = file.getInputStream()) {
                Files.copy(in, target, StandardCopyOption.REPLACE_EXISTING);
            }
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
        Ticket.Attachment a = new Ticket.Attachment();
        a.setId(id);
        a.setOriginalFilename(orig);
        a.setContentType(contentType);
        a.setSize(file.getSize());
        a.setStoredObjectName(stored);
        return a;
    }

    public Resource loadAsResource(String ticketId, Ticket.Attachment att) {
        if (att == null || att.getStoredObjectName() == null) {
            return null;
        }
        try {
            Path p = uploadRootAbsolute.resolve(ticketId).resolve(att.getStoredObjectName()).normalize();
            if (!p.startsWith(uploadRootAbsolute) || !Files.exists(p)) {
                return null;
            }
            return new UrlResource(p.toUri());
        } catch (Exception e) {
            return null;
        }
    }

    /**
     * Removes the on-disk directory for a ticket (all stored attachment files). No-op if missing.
     */
    public void deleteTicketUploads(String ticketId) {
        if (ticketId == null || ticketId.isBlank()) {
            return;
        }
        try {
            Path dir = uploadRootAbsolute.resolve(ticketId).normalize();
            if (!dir.startsWith(uploadRootAbsolute) || !Files.isDirectory(dir)) {
                return;
            }
            try (var walk = Files.walk(dir)) {
                walk.sorted(Comparator.reverseOrder()).forEach(p -> {
                    try {
                        Files.deleteIfExists(p);
                    } catch (IOException e) {
                        throw new UncheckedIOException(e);
                    }
                });
            }
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    private static String extractExtension(String name) {
        int i = name.lastIndexOf('.');
        if (i < 0 || i == name.length() - 1) {
            return "";
        }
        return name.substring(i + 1).toLowerCase(Locale.ROOT);
    }

    private static final Set<String> IMAGE_EXTS = Set.of(
        "png", "jpg", "jpeg", "gif", "webp", "bmp", "heic", "heif", "avif", "tif", "tiff");

    /**
     * Browsers on Windows may send {@code application/octet-stream} for images; accept known extensions.
     */
    private static String normalizeAndValidateImageContentType(String raw, String extLower) {
        if (raw == null || raw.isBlank()) {
            if (extLower.isEmpty() || !IMAGE_EXTS.contains(extLower)) {
                return null;
            }
            if ("jpg".equals(extLower) || "jpeg".equals(extLower)) {
                return "image/jpeg";
            }
            if ("heif".equals(extLower) || "heic".equals(extLower)) {
                return "image/heic";
            }
            if ("avif".equals(extLower)) {
                return "image/avif";
            }
            if ("tif".equals(extLower) || "tiff".equals(extLower)) {
                return "image/tiff";
            }
            return "image/" + extLower;
        }
        String low = raw.toLowerCase(Locale.ROOT);
        if (low.startsWith("image/")) {
            return low;
        }
        if (("application/octet-stream".equals(low) || "binary/octet-stream".equals(low))
            && !extLower.isEmpty() && IMAGE_EXTS.contains(extLower)) {
            if ("jpg".equals(extLower) || "jpeg".equals(extLower)) {
                return "image/jpeg";
            }
            if ("heif".equals(extLower) || "heic".equals(extLower)) {
                return "image/heic";
            }
            if ("avif".equals(extLower)) {
                return "image/avif";
            }
            if ("tif".equals(extLower) || "tiff".equals(extLower)) {
                return "image/tiff";
            }
            return "image/" + extLower;
        }
        return null;
    }
}
