Machixo Project Library — repo.adderall.pro

Static GitHub Pages site. No build step, backend, credentials, or API keys are required.

- index.html — featured project and searchable library
- projects/ — individual project pages, rendered documentation and resources
- releases/ — recent public GitHub releases, with a 15-minute browser cache and fallback links
- downloads/ — latest release and calculator links
- docs/ — documentation snapshots retained from the project repositories
- assets/profile.gif — animated avatar and favicon

The three project animations use the existing public banner assets hosted on stick.adderall.pro. The featured preview intentionally crops the center of the current Gamepad Overlay banner to fit the showcase; the library previews retain the full 5:1 ratio. WarMusic has a published screenshot, and Aimer Sense remains marked in development.

Deployment: GitHub Pages, main branch, repository root. The CNAME file preserves repo.adderall.pro. The release page uses GitHub's unauthenticated public API; it gracefully falls back to release links if the API is unavailable or rate-limited.