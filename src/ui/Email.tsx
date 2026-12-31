import { site } from '../content/site'

const [user, host] = site.email.split('@')

export const Email = () => (
  <a className="email" data-cursor="Write" href={`mailto:${site.email}`} aria-label={site.email}>{user}<i>@</i>{host}</a>
)
