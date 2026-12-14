# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

## [1.12.0] - 2026-12-14

### Added

- Assets: "warranty until" date on items with shortcuts from the purchase date, an optional reminder a chosen number of days before it ends, and a list of items whose warranty ends within 60 days (#51)
- Assets: receipts on items: images shown as thumbnails and PDFs as file entries, opened in a new tab, added by file picker, drag and drop or pasting an image, deleted from the item form (#50)

## [1.11.0] - 2026-12-10

### Changed

- Assets: sets in the list are collapsed by default and remember being expanded for the browser session, category and status filters persist for the session, and saving or cancelling an item opened from a set page returns to that set (#47)

## [1.10.0] - 2026-12-08

### Changed

- Assets: items with brand, model, description, optional price and an optional set replace assets with components; the list groups items by set with loose items sorted in between, the set header shows status and the sum of the visible items, and the total shows how many items have no price (#46)

### Added

- Assets: set page with name, description, comments, "+ Item" and a delete dialog that keeps or deletes the items; the item form has a set picker with "New set…", brand and dealer suggestions and a Duplicate button (#46)

## [1.9.0] - 2026-12-03

### Added

- Assets: list with total value and category/status filter, creation form with an optional first purchase, and an edit page with editable components and comments (#31)

### Changed

- Work time: hourly wage, employment percent, daily target hours and wage rates are a dated history in the work time settings; every day is calculated with the conditions valid on its date, and a month that spans a wage change shows one base wage line per hourly wage (#44)
- Work time: the month navigation reaches the next year

### Fixed

- Login shows "Invalid credentials" only for rejected credentials; an unreachable server and other errors get their own message (#45)
- Clicking a journal entry in the day view opens it for editing instead of deleting it; deleting happens from the edit dialog (#42)

## [1.8.0] - 2026-12-01

### Added

- Kanban boards can be filtered by one or more tags (#40)
- Kanban boards offer an alternative vertical list layout, remembered per board (#41)

### Changed

- Journal and tags: text on a colored background switches to dark text on mid-bright colors such as #cc9900 and #669900
- Notes tag filter now supports selecting multiple tags; a note must have all selected tags
- Tag suggestions now tolerate typos and different word order (#39)
- Beer daily and monthly charts now plot liters instead of entry count (#38)

## [1.7.1] - 2026-09-27

### Changed

- Renamed "Life Map" to "Breadcrumbs" — route, page/lib files, and code identifiers all updated (#37)

## [1.7.0] - 2026-09-26

### Added

- About view (app version + changelog), reachable by any user via an Info icon in the top bar; merged into the former admin-only `/admin` page, now `/about` (#36)

## [1.6.0] - 2026-09-26

### Added

- Kanban: an optional default tag when creating a column, applied automatically to a card created in it (#34)
- Life Map: new "Today" time range preset (midnight to now, local time), now the default when Life Map opens (#33)
- Kanban: a "Done" button in the card dialog tags the card "done" and moves it into a "Done" column, creating it if needed (#35)

## [1.5.0] - 2026-09-24

### Changed

- Notes and Kanban now share one tag pool and color per name (#32), matching the backend merge; tag-autocomplete in both features now comes from the new `GET /api/v1/tags` endpoint instead of only tags on already-loaded items. Kanban card tags now render in their assigned color, matching Notes, and gained an autocomplete suggestion list in the card editor.

## [1.4.0] - 2026-09-18

### Added

- Added Journal: a calendar-first, domain-organized replacement for Chores, running alongside it — month view with week numbers and multi-day event bars, a day view, a domain/type filter, and domain/type management, reusing the existing type editor (#28)

- Added color to Notes tag chips (list rows and filter pills), matching each tag's backend-assigned color (#30)

### Fixed

- Notes: the tag filter no longer resets when opening a note and navigating back (#29)

## [1.3.0] - 2026-09-17

### Added

- Added a Fuel page: fills, stations with map picker, price log, and consumption stats (#21)
- Added a Baking page: sourdough step plan, snooze, history, foreground reminders (#24)
- Added a Vehicle Service page: maintenance log with category tags and custom tags (#25)
- Added a Beer log page: quick-log buttons, history, daily/monthly charts, yearly summary (#22)
- Added vehicle management: create, edit, delete, with an MFK-due badge (#27)
- Added a Settings page for profile fields, change password, and default vehicle (#23)

### Fixed

- Fixed the Kanban card dialog crashing (and the app becoming unresponsive afterward) when opening a card with no description set (#20)
- Fixed the Notes/Kanban rich-text field in Firefox: no keyboard input accepted at all, Space and Backspace/Delete sometimes misfiring or desyncing from the field's content, and a line break not showing until the next character was typed (#20)

## [1.2.0] - 2026-09-17

### Added

- Added a collapse toggle to Kanban columns, showing just the name and card count in a narrow strip; state is remembered per board in the browser (#12)
- Added proactive access-token refresh, scheduled shortly before expiry and backstopped on tab focus, instead of only refreshing on mount and after a request already got a 401 (#18)
- Added a global error toast so a failed request surfaces to the user instead of failing silently (#18)

### Changed

- Changed the Notes content field and Kanban card description field from a markup-toolbar-on-plain-textarea to a full WYSIWYG rich-text editor, matching urs-android's own editor (#20)
- Changed the app-wide page background and card style to the glass-style look already used on the Kanban screens, rolled out incrementally page by page (#26)
- Changed the Kanban card description field to a rich-text editor with the same markup toolbar as Notes (bold/italic/underline/link/bullet/numbered/indent), fixing it not behaving as a proper multi-line input (#16)
- Changed Kanban columns and board cards (on both the board detail and boards list screens) from a flat bordered card to a glass-style look (subtle tinted fill, thin rim, soft inward-fading glow) against a diagonal background gradient, matching the mockup used for urs-android's own Kanban columns (#17)

### Fixed

- Fixed Kanban columns not filling the available screen height, so horizontal swipe/scroll works anywhere on screen and a long column scrolls internally instead of growing past it (#14)
- Fixed saving a Kanban card giving no feedback; it now closes the dialog and shows a confirmation on success, and shows an error inline on failure instead of failing silently (#15)
- Fixed dragging a Kanban card or column past its own position landing one slot further than intended
- Fixed a dragged Kanban card getting visually clipped at its column's edge and fighting the board's own horizontal scroll, by rendering the dragged card/column in a floating overlay instead of moving it in place
- Fixed a dropped Kanban card visibly flying back to its old column before jumping to the new one, by applying the move to a dedicated local state synchronously on drop instead of writing into the query cache (whose own change notifications are deferred a tick, too late for the drop animation to see)
- Fixed the Notes bullet/numbered list toolbar buttons not toggling off an existing marker, and Enter inside a list not continuing (or exiting, on an empty item) the list on the new line (#19)

## [1.1.0] - 2026-09-16

### Security

- Switched the household-member picker to the new `GET /api/v1/household-users` endpoint; `GET /api/v1/getuser` now only ever returns the caller's own profile (#13)

## [1.0.0] - 2026-09-15

First public release.

## [0.4.0] - 2026-09-15

### Added

- LICENSE (MIT).

### Security

- Reworded code comments describing the `getuser` endpoint's response handling, and trimmed infra-mechanism detail from deploy templates and the admin page comment.

## [0.3.0] - 2026-09-13

### Added
- Kanban feature: boards, freely orderable columns and cards with drag-and-drop within and across columns, card detail (description, due date, priority, tags, checklist, optional linked note) (#11)

## [0.2.0] - 2026-09-12

### Added
- Inventory feature: inventories, product grid with quantity tracking, low-stock thresholds, reminders, sharing (#6)
- Shopping List feature: lists, item grid grouped by category, notes/quantity/on-sale, recently-used quick-add, sharing (#7)
- Life Map feature: read-only GPS history view with time-range filter, gradient track, muted map style (#8)
- Work Time feature: entries with breaks, monthly hours/wage summary, month overrides, wage-rule settings (#9)

### Fixed
- Chores: tracker-event and tracker-type updates failing silently (PUT responses parsed as JSON despite the backend returning 204 No Content)
- Chores: "Log now" creating an event with no time/note instead of opening the entry form

### Changed
- Chores calendar: outline today's date

## [0.1.0] - 2026-09-11

### Added
- Deployment pipeline: GitHub Actions image build, staging environment, admin-triggered rollout (#1)
- Authentication (httpOnly-cookie refresh) and Home feature-tile grid (#2)
- Notes feature (#3)
- Chores feature (#5)
