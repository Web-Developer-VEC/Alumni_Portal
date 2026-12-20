# Portal input audit guide

Routes below are relative to your running portal URL. Replace `ROLE` with `student`, `alumni`, or `admin` where that role has access. Replace `:id` with an actual record ID. Some inputs appear only after opening a modal, editing, or signing in with the appropriate role.

This is a source-code inventory. Check each field in the running app for required status, format, length, range, error messages, and server-side rejection.

## Public and authentication
- `/login` — username/email, password, Google sign-in.
- `/register` — email and OTP, password and confirmation, then personal information (name, mobile, birth date, gender, photo), academic information (register number, programme, department, batch), address (address, city, state, country, pincode), professional information (status, company, designation, industry, work location, official email, LinkedIn), and consent.
- `/feedback` — inspect the page for its current availability.

## Signed-in pages
- `/ROLE` — navbar global search and profile menu. Feed post cards include comments, reporting and sharing dialogs, where available.
- `/ROLE/members` — name search, location, department, company, batch and role filters; open a member profile.
- `/ROLE/profile` — choose Edit and each section. Personal details include name, birth date, gender, mobile, email and department where editable. Education includes register number, programme, department and batch. Address includes address, city, state, country and pincode. Current status includes organization, designation, industry, work location, official email and LinkedIn. Also check photo upload and Your Posts search and sort.
- `/ROLE/profile/:id` — open another member, then Report user for reason and description. Visibility depends on role and ownership.
- `/ROLE/events` — search and category filters. Admins can open New event or the pencil on a card. Check image, title, category, date, start/end times, venue, organizer, capacity, registration link, speakers, guest search and description.
- `/ROLE/events/:id` — event details; check registration/attendance actions where available and admin search/share controls.
- `/ROLE/gallery` — gallery search/filter controls where shown. Admin edit mode exposes album name, file uploads, photo selection and deletion confirmations.
- `/student/messages` and `/alumni/messages` — conversation search, in-chat search, message composer, attachment pickers and conversation search.
- `/ROLE/notifications` — notification filters and mark-as-read actions.
- Imported students on first login — profile completion dialog with birth date, gender, address, city, state, country, postal code, current password and new password.

## Alumni
- `/alumni/createpost` — title (25 characters), post type, content (500 characters), company, role, location, package, eligibility, skills (10 maximum, 24 characters each), freshers/remote/referral flags, start/end/deadline dates, link and attachments (up to 6 images, 10 MB each; document mode also has a single-document limit).
- `/alumni/mentor` — Register for mentorship. Check keywords, motivation, fields of interest and progress; sample applications can be opened separately.

## Administration
- `/admin/dashboard` → Users — search, role/status filters, create/edit user dialog, name, email, initial password, role, programme, branch, batch start/end year, company. Batch output uses `YYYY - YYYY`.
- Users → Import students — template download, XLSX file picker, validation preview, Edit on invalid rows, replacement password, programme/branch and year selectors, revalidation and insertion.
- Posts → Published Posts / Pending Approval / Reported Posts — search published/reported posts; open Edit for title, description, role, company, location, eligibility, package and application link. Check moderation, report details and comment removal.
- Announcements — title, message and optional link; open Edit on a published announcement.
- Reports → Users / Posts — report status filter, warning message, dismiss, suspend and restore dialogs.
- Analytics — role, verification, department, batch, registration date range and export controls. Test reversed dates and empty filters.
- Events — select an event, reminder message, attendance checkboxes and report export.
- `/admin/alumni-approval` — review registration; rejection reason input.
- `/admin/post-approval` — review post; rejection reason input.

## Suggested checks
For each field, test blank, valid, invalid format, exact limit, one above limit and whitespace. For dates test invalid dates, boundary dates and reversed ranges. For uploads test wrong file type, oversized files, duplicate rows and valid files. Verify the response and persisted result using a test account. Avoid submitting destructive actions on production data.
