import { Link } from 'react-router-dom'

/**
 * CampusCore wordmark for manager/technician shells — matches admin visual identity.
 * @param {'default' | 'adminCaps'} variant  adminCaps: all-caps CAMPUS CORE (admin-style rail)
 * @param {string} [logoSrc]  Optional mark image (defaults to /favicon.png)
 */
export default function PortalShellBrand({ homeTo, roleLabel, variant = 'default', logoSrc = '/favicon.png' }) {
  const isCaps = variant === 'adminCaps'
  return (
    <Link
      to={homeTo}
      className={`portalSidebarBrand${isCaps ? ' portalSidebarBrand--adminCaps' : ''}`}
      aria-label="CampusCore home"
    >
      {isCaps ? (
        <div className="portalSidebarBrandImgWrap">
          <img className="portalSidebarBrandImg" src={logoSrc} alt="" width={44} height={44} />
        </div>
      ) : (
        <img className="portalSidebarBrandImg" src={logoSrc} alt="" width={40} height={40} />
      )}
      <div className="portalSidebarBrandText">
        {isCaps ? (
          <div className="portalSidebarBrandTitle portalSidebarBrandTitle--allcaps" aria-hidden="true">
            <span className="portalWordmarkLine1">CAMPUS</span>
            <span className="portalWordmarkLine2">CORE</span>
          </div>
        ) : (
          <div className="portalSidebarBrandTitle">
            <span className="portalSidebarBrandTitleCampus">Campus</span>
            <span className="portalSidebarBrandTitleCore">Core</span>
          </div>
        )}
        {roleLabel ? <div className="portalSidebarBrandSub">{roleLabel}</div> : null}
      </div>
    </Link>
  )
}

/**
 * @param {boolean} showRolePill  set false for a clean admin-like bar (title only)
 * @param {'default' | 'adminBar'} titleVariant  adminBar: solid white wordmark (manager rail)
 */
export function PortalTopbarTitle({ roleLabel, showRolePill = true, titleVariant = 'default' }) {
  const bar = titleVariant === 'adminBar'
  return (
    <div className="portalTopbarTitleGroup">
      <span className={`portalTopbarMark${bar ? ' portalTopbarMark--titleBar' : ''}`}>
        <span className="portalTopbarMarkCampus">Campus</span>
        <span className="portalTopbarMarkCore">Core</span>
      </span>
      {showRolePill && roleLabel ? <span className="portalTopbarRolePill">{roleLabel}</span> : null}
    </div>
  )
}
