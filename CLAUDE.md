# Nutrium – Project Context

Basic context for every chat on this project. Keep it up to date as things change.

## The project
- The project is the Webflow site currently named **"Nutrium Languages Infrastructure"**.
  - Site ID: `6ab7ecfe524908a095fe477c`
  - Short name: `nutrium-languages-infrastructure` (staging: `nutrium-languages-infrastructure.webflow.io`)
  - Webflow workspace ID: `640f227a76765d27e0b3beee`
- The site name may change. Use the site ID above to find it.
- This repo (`nutrium-dev`) holds the local dev files (`css/`, `js/`, `scripts/`, `md/`) that go with the Webflow build.

## Styling system
- The project uses the **Client-First (Relume) style guide**, plus **added custom classes**.
- Reuse existing classes and follow the Client-First naming before creating anything new.

## Design
- Design files are in Figma: https://www.figma.com/design/osbEOQ7AEpyEvMDNi1Gxtl/Nutrium----Forwwward?node-id=2096-269
- The Figma file is a **work in progress**. It will grow as new pages and components are added, so re-check it instead of assuming earlier content is complete.

## Design reference pages
- `../nutrium-design-ref` holds example pages, one folder per example, named `YYYY-MM-DD-page_name`. The design team generated them with Claude **only** to show how a page should look and feel.
- More examples will be added over time, so list the directory each time instead of relying on an earlier read.
- When asked to build something, check there for a relevant example as well as in Figma. This is most useful for complex components with specific animations.
- **Never use what's there directly.** Always:
  1. Adapt it to Webflow, using components that already exist when applicable.
  2. Adapt the code to this repo, using GSAP whenever possible, even if the example does not.
- If an example and Figma disagree, ask which one to follow.

## Build principles
- **Use Relume Webflow components wherever possible**, to avoid building from scratch. Suggest suitable ones when asked.
- The site must be **easy and intuitive for the client to edit**:
  - Use Webflow **components** and the **CMS** as much as possible.
  - Avoid rebuilding similar elements from scratch.

## Task tracking
- **Notion "DEV:" board** is for smaller internal tasks only.
  - Location: Nutrium page > Ongoing > Projects Timeline.
  - URL: https://app.notion.com/p/forwwward-studio/d1ddad93fcee83d0b1a30171d2156f84?v=460dad93fcee826e8c6e08ab13939681
  - Properties: Name, Status, Priority, Assign, Date, Page.
- **The main work board is in Trello.** It is the client's choice of tool and I don't have access to it.
  - There are larger tasks beyond the Notion DEV board.
  - The user will say what the current large task is. Ask if it is unclear, and don't infer it from Notion alone.

## Other references
- `md/WEBFLOW_PAGE_BUILD_GUIDE.md` – page build guide
- `md/OLD-NUTRIUM_SITE_STRUCTURE.md` – structure of the old Nutrium site
