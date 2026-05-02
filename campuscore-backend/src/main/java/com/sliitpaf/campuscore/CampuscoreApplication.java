package com.sliitpaf.campuscore;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.ConfigurationPropertiesScan;
import org.springframework.scheduling.annotation.EnableAsync;

@SpringBootApplication
@ConfigurationPropertiesScan
@EnableAsync
public class CampuscoreApplication {

	public static void main(String[] args) {
		SpringApplication.run(CampuscoreApplication.class, args);
	}

}
