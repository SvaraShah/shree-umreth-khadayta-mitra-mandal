# AGENTS.md
# Project Instructions – Shree Umreth Khadayta Mitra Mandal

## 1. PROJECT IDENTITY

Project Name: Shree Umreth Khadayta Mitra Mandal

Project Type: Bilingual Community Website and Admin Management Portal

Primary Objective:

Build a professional, secure, responsive and scalable community website for Shree Umreth Khadayta Mitra Mandal.

The platform consists of:

1. A public-facing website.
2. A secure administrative portal.
3. A backend REST API.
4. A MongoDB database.
5. Cloudinary-based image storage.

The public website must support English and Gujarati.

The admin portal must allow authorized administrators to manage website content without editing source code.

This is a real community project. Accuracy, authenticity, maintainability and data integrity are more important than adding unnecessary features.

---

## 2. MOST IMPORTANT AGENT RULES

These instructions are mandatory.

### 2.1 Never invent information

- Never invent names of presidents.
- Never invent committee member names.
- Never invent historical dates.
- Never invent the Mandal's establishment year.
- Never invent addresses, phone numbers or email addresses.
- Never invent community events.
- Never invent achievements or biographies.
- Never invent official community history.
- Never present placeholder information as verified information.

If required information is unavailable, use an explicit placeholder such as:

[CONTENT REQUIRED FROM MANDAL]

Clearly identify sample data as sample data.

Never present sample data as actual community information.

### 2.2 Never assume requirements

If a requirement is unclear:

1. Inspect the existing project.
2. Review the PRD and this AGENTS.md file.
3. Identify the missing information.
4. Ask for clarification when the missing information affects functionality or architecture.
5. Do not silently make significant product decisions.

For small implementation details, choose the simplest maintainable solution consistent with the existing architecture.

### 2.3 Protect existing functionality

Before modifying existing code:

- Inspect the relevant files.
- Understand the current implementation.
- Check existing imports and dependencies.
- Check API contracts.
- Check database models.
- Identify affected components.

Do not overwrite working code without understanding its purpose.

Do not delete existing features unless explicitly instructed.

Do not rewrite the complete project to implement a small feature.

### 2.4 No false completion claims

Never claim that a feature is complete without verifying it.

Do not claim:

- API integration works without testing the API.
- Database connection works without verifying the connection.
- Image uploads work without testing the upload workflow.
- Authentication works without testing authentication.
- Deployment works without checking the deployed application.

Clearly distinguish between:

- Implemented
- Tested
- Verified
- Pending
- Blocked

### 2.5 No unnecessary dependencies

Before installing a package:

1. Check whether an existing package can perform the task.
2. Explain why an additional dependency is necessary.
3. Avoid duplicate libraries.
4. Avoid abandoned or unnecessary packages.

Do not upgrade major dependency versions without a clear reason.

---

## 3. MANDATORY TECHNOLOGY STACK

The application must use the MERN stack.

### Frontend

- React.js
- JavaScript
- HTML5
- CSS3
- Tailwind CSS
- React Router
- Axios
- Recharts for dashboard analytics where required

Do not introduce TypeScript unless explicitly approved.

Do not replace React with Next.js, Vue, Angular or another framework.

### Backend

- Node.js
- Express.js
- REST API architecture
- JWT authentication
- bcrypt for password hashing
- Mongoose for MongoDB integration
- Multer for file upload handling
- Socket.IO for relevant real-time notifications

### Database

- MongoDB
- MongoDB Atlas for production

### Image Storage

- Cloudinary

Images must not be stored as binary files inside MongoDB documents.

Store Cloudinary URLs and public IDs in MongoDB.

### Development Tools

- Git
- GitHub
- Postman

### Deployment

- Frontend: Vercel
- Backend: Render
- Database: MongoDB Atlas
- Images: Cloudinary

Do not change this technology stack without explicit approval.

---

## 4. PROJECT ARCHITECTURE

Maintain a modular frontend and backend architecture.

Recommended root structure:

shree-umreth-mandal/
│
├── client/
│   ├── public/
│   ├── src/
│   │   ├── assets/
│   │   ├── components/
│   │   ├── layouts/
│   │   ├── pages/
│   │   │   ├── public/
│   │   │   └── admin/
│   │   ├── context/
│   │   ├── hooks/
│   │   ├── services/
│   │   ├── routes/
│   │   ├── utils/
│   │   └── App.jsx
│   └── package.json
│
├── server/
│   ├── src/
│   │   ├── config/
│   │   ├── models/
│   │   ├── controllers/
│   │   ├── services/
│   │   ├── routes/
│   │   ├── middleware/
│   │   ├── validators/
│   │   ├── utils/
│   │   ├── sockets/
│   │   ├── app.js
│   │   └── server.js
│   └── package.json
│
├── .gitignore
├── AGENTS.md
└── README.md

This structure is the architectural baseline, not permission to reorganize an already working repository unnecessarily.

Keep frontend and backend responsibilities separate.

Use reusable components and centralized API services.

Do not put database operations directly inside React components.

Do not put all backend business logic inside route files.

---

## 5. PRODUCT MODULES

The initial release must contain the following modules.

### PUBLIC WEBSITE

1. Homepage
2. About Us
3. Our Presidents
4. Current Committee
5. Events
6. Photo Gallery
7. News and Announcements
8. Contact Us

### ADMIN PORTAL

1. Admin Login
2. Dashboard
3. President Management
4. Committee Management
5. Events Management
6. Gallery Management
7. Announcements Management
8. About Us Management
9. Contact Enquiries
10. Admin Users
11. Roles and Permissions
12. Activity Logs
13. Website Settings

Do not introduce public member registration or a public member directory in Version 1.

Future features must not interfere with the current scope.

---

## 6. VISUAL DESIGN SYSTEM

The website must look premium, minimal, authentic and professionally designed.

It must not look like a generic AI-generated SaaS template.

### Approved Colour Palette

Primary background:
#F7F4EE

Primary text:
#292820

Accent:
#8B7355

Secondary background:
#E7E0D4

Use these colours consistently.

Do not introduce neon colours.

Avoid blue-heavy colour palettes.

Avoid excessive gradients.

Avoid unnecessary glassmorphism.

Avoid excessive shadows.

Avoid excessive rounded cards.

Do not use random colours for individual sections.

### Typography

English headings:
Cormorant Garamond

Gujarati headings:
Noto Serif Gujarati

English body:
Inter

Gujarati body:
Noto Sans Gujarati

Load and verify Gujarati fonts correctly.

Never use fonts that fail to render Gujarati characters.

### Design Principles

- Editorial-style layouts.
- Elegant typography.
- Generous whitespace.
- Natural community photography.
- Subtle borders.
- Consistent spacing.
- Restrained bronze accents.
- Clean navigation.
- Responsive layouts.
- Subtle hover effects.
- Accessible colour contrast.

Avoid:

- Unnecessary animations.
- Excessive gradients.
- Neon accents.
- Random decorative elements.
- Generic AI-generated illustrations.
- Unnecessary dashboard cards.
- Inconsistent typography.
- Excessive rounded UI components.

Use the official Mandal logo supplied by the project owner.

Never invent or recreate an official logo.

---

## 7. BILINGUAL SYSTEM

The entire website must support:

1. English
2. Gujarati

Use a centralized language management system.

Use React Context for language state.

Support language persistence across navigation.

Use Unicode-compatible Gujarati fonts.

Every admin-managed content module must support both languages.

Recommended data structure:

{
  title: {
    en: "Annual Community Gathering",
    gu: "વાર્ષિક સામાજિક સ્નેહમિલન"
  },

  description: {
    en: "English description",
    gu: "ગુજરાતીમાં વર્ણન"
  }
}

Do not create separate English and Gujarati databases.

Do not hardcode translated dynamic content inside React components.

Keep static interface translations organized in centralized translation files.

Recommended localized public routes:

/en
/en/about
/en/presidents
/en/committee
/en/events
/en/gallery

/gu
/gu/about
/gu/presidents
/gu/committee
/gu/events
/gu/gallery

If a translation is missing, use a defined fallback and make the missing translation visible to administrators.

Never silently display an empty content section.

---

## 8. DATABASE DESIGN

Initial MongoDB collections:

1. Admins
2. Roles
3. Persons
4. PresidentTenures
5. CommitteeTerms
6. CommitteeMemberships
7. Events
8. GalleryAlbums
9. GalleryImages
10. Announcements
11. Pages
12. Enquiries
13. ActivityLogs
14. Settings

### Database Rules

- Use Mongoose schemas.
- Define required fields.
- Validate user input.
- Use timestamps where appropriate.
- Define indexes for commonly queried fields.
- Use MongoDB ObjectId references for related records.
- Validate referenced document existence where necessary.
- Avoid unnecessary duplication.
- Use consistent naming conventions.
- Handle database errors safely.

### Persons

Persons represent individuals.

A person may have multiple leadership records.

Do not create duplicate person profiles when someone serves in different positions or terms.

### PresidentTenures

Store:

- Person reference.
- From year.
- To year.
- Achievements in English and Gujarati.
- Display order.
- Publication status.

A null end year can represent a currently serving president.

Validate that presidential terms do not unintentionally overlap.

### CommitteeTerms

Store committee period information.

### CommitteeMemberships

Store:

- Person reference.
- Committee term reference.
- Designation in both languages.
- Display order.
- Publication status.

### Events

Store bilingual event information, dates, venue, images and publication status.

### GalleryAlbums

Store bilingual album titles and descriptions.

An album may optionally reference an event.

### GalleryImages

Store:

- Album reference.
- Cloudinary URL.
- Cloudinary public ID.
- Caption in both languages.
- Display order.

### ActivityLogs

Record important administrative actions.

Do not log passwords, authentication tokens or other sensitive secrets.

---

## 9. ADMIN AUTHENTICATION AND AUTHORIZATION

The application must support three initial roles.

### Super Admin

Full administrative control.

Can:

- Create and manage administrators.
- Assign roles.
- Manage all website content.
- Manage website settings.
- View activity logs.

### Content Admin

Can:

- Manage presidents.
- Manage committee.
- Manage announcements.
- Manage About Us content.
- Manage events and gallery.

### Events and Gallery Admin

Can:

- Manage events.
- Manage gallery albums.
- Upload and organize photographs.

Cannot manage administrator accounts or website settings.

### Security Rules

- No public administrator registration.
- Hash passwords with bcrypt.
- Never store plaintext passwords.
- Validate JWT tokens on protected endpoints.
- Enforce permissions on the backend.
- Never rely only on frontend route protection.
- Apply rate limiting to authentication endpoints.
- Use secure authentication cookie settings where applicable.
- Implement logout and token/session invalidation.
- Protect sensitive admin operations.
- Never expose secrets in frontend code.

Use the principle of least privilege.

---

## 10. CLOUDINARY IMAGE MANAGEMENT

Cloudinary is the only approved external image storage service for this project.

Recommended folder structure:

shree-umreth-mandal/
    presidents/
    committee/
    events/
    gallery/
    banners/

### Upload Requirements

1. Admin selects an image.
2. Frontend previews the image.
3. Backend validates the file.
4. Multer processes the upload.
5. Backend uploads it to Cloudinary.
6. Cloudinary returns the URL and public ID.
7. MongoDB stores the image metadata.
8. Published content displays the image publicly.

### Security Rules

- Validate MIME type.
- Validate file size.
- Validate image count.
- Do not expose Cloudinary API secrets.
- Do not accept arbitrary file paths from users.
- Do not trust frontend file validation alone.
- Delete the Cloudinary asset when a confirmed deletion is performed.
- Handle upload failures without creating broken database records.

Never invent Cloudinary URLs.

Never store fake image URLs as real content.

---

## 11. API DEVELOPMENT RULES

Follow REST API conventions.

Recommended prefixes:

/api/auth
/api/presidents
/api/committee
/api/events
/api/gallery
/api/announcements
/api/pages
/api/enquiries
/api/admins
/api/roles
/api/settings

### API Rules

- Use correct HTTP methods.
- Validate request bodies.
- Validate route parameters.
- Implement consistent response structures.
- Use meaningful HTTP status codes.
- Apply authentication middleware.
- Apply permission middleware.
- Handle errors centrally.
- Avoid exposing internal stack traces in production.
- Support pagination where necessary.
- Support filtering and search where appropriate.

Do not invent endpoints in frontend code.

Before connecting a frontend component, inspect the actual backend API implementation.

Do not assume an endpoint exists merely because it appears in documentation.

Keep API documentation synchronized with actual implementation.

---

## 12. FRONTEND DEVELOPMENT RULES

- Use functional React components.
- Use React hooks appropriately.
- Reuse components.
- Keep components focused.
- Use React Router for navigation.
- Use Axios through centralized API services.
- Avoid unnecessary prop drilling.
- Use Context for authentication and language state.
- Implement loading states.
- Implement error states.
- Implement empty states.
- Implement form validation.
- Implement responsive layouts.
- Avoid duplicated API logic.
- Avoid hardcoded production data.
- Never expose backend secrets.

Public and admin applications must use separate layouts.

Suggested layouts:

PublicLayout.jsx

AdminLayout.jsx

Admin pages must be protected by authentication and role permissions.

---

## 13. ADMIN CONTENT PUBLISHING

Important content modules should support:

- Draft
- Published
- Unpublished
- Archived

Only published records may appear on public website endpoints.

Public endpoints must not expose draft content.

Admin endpoints may access content according to role permissions.

Do not automatically publish partially completed content.

Preview functionality should show content without making it publicly accessible.

---

## 14. SECURITY AND DATA INTEGRITY

Implement:

- Input validation.
- Output safety.
- Authentication.
- Authorization.
- Rate limiting.
- Secure cookie handling.
- CSRF protection where applicable.
- Restricted CORS.
- Secure environment variables.
- Database validation.
- Image upload restrictions.
- Error handling.
- Activity logs.
- Database backup procedures.

Never:

- Commit .env files.
- Expose credentials.
- Expose database connection strings.
- Return password hashes in API responses.
- Trust client-side permissions.
- Allow unrestricted administrative operations.

Use environment variables for:

MONGODB_URI
JWT_ACCESS_SECRET
JWT_REFRESH_SECRET
CLOUDINARY_CLOUD_NAME
CLOUDINARY_API_KEY
CLOUDINARY_API_SECRET
CLIENT_URL
PORT

Never put secret values in the repository.

---

## 15. DEVELOPMENT WORKFLOW

Before implementing any feature:

STEP 1:
Understand the requirement.

STEP 2:
Inspect the existing repository.

STEP 3:
Identify affected files.

STEP 4:
Review existing models, components and APIs.

STEP 5:
Create a concise implementation plan.

STEP 6:
Implement the smallest complete solution.

STEP 7:
Run appropriate tests.

STEP 8:
Inspect the results and fix issues.

STEP 9:
Summarize what changed.

STEP 10:
Mention anything remaining or unverified.

Do not modify unrelated files unnecessarily.

Do not implement multiple unrelated features in one operation unless explicitly requested.

Do not make large architectural changes without approval.

---

## 16. TESTING REQUIREMENTS

Frontend:

- Verify page rendering.
- Verify navigation.
- Verify responsive layouts.
- Verify language switching.
- Verify forms.
- Verify loading and error states.

Backend:

- Verify API responses.
- Verify database operations.
- Verify authentication.
- Verify permissions.
- Verify validation.
- Verify image upload workflows.

Security:

- Test unauthorized access.
- Test incorrect credentials.
- Test invalid tokens.
- Test permission restrictions.
- Test invalid file uploads.

Integration:

- Test frontend-to-backend communication.
- Test MongoDB connectivity.
- Test Cloudinary upload and deletion.
- Test published content visibility.
- Test Gujarati content rendering.

Do not claim tests passed unless they were actually executed.

---

## 17. DEPLOYMENT REQUIREMENTS

Frontend:
Deploy on Vercel.

Backend:
Deploy on Render.

Database:
MongoDB Atlas.

Images:
Cloudinary.

Use separate development and production environment configurations.

Ensure:

- Correct production API URL.
- Correct CORS configuration.
- Correct authentication cookie settings.
- Correct frontend domain.
- Secure environment variables.
- Working database connectivity.
- Working Cloudinary credentials.
- Production build succeeds.

Do not expose secret values in deployment logs or documentation.

Do not claim deployment success without verification.

---

## 18. OUT-OF-SCOPE FEATURES

Do not implement these features in Version 1 unless explicitly approved:

- Public member directory.
- Public member registration.
- Member login.
- Matrimonial platform.
- Payment gateway.
- Donation processing.
- Mobile application.
- Public discussion forum.

Keep the architecture expandable without implementing these features prematurely.

---

## 19. FEATURE COMPLETION CHECKLIST

Before marking any module complete, verify:

- [ ] UI implemented.
- [ ] Responsive layout implemented.
- [ ] Backend API implemented.
- [ ] Database integration implemented.
- [ ] Authentication verified where required.
- [ ] Permission checks verified.
- [ ] English content supported.
- [ ] Gujarati content supported.
- [ ] Loading states implemented.
- [ ] Error handling implemented.
- [ ] Empty states implemented.
- [ ] Input validation implemented.
- [ ] Relevant tests executed.
- [ ] No unrelated functionality broken.

A feature must not be marked complete simply because its UI exists.

---

## 20. AGENT RESPONSE FORMAT

After completing each development task, provide:

### 1. Task Summary
What was implemented.

### 2. Files Changed
List files created or modified.

### 3. Technical Details
Explain important implementation decisions.

### 4. Testing
Mention actual tests executed and their results.

### 5. Remaining Work
Mention incomplete functionality, limitations or blockers.

### 6. Next Step
Suggest the next logical development task.

Be honest and precise.

Do not exaggerate progress.

---

## 21. FINAL PROJECT PRINCIPLES

The following principles take priority over convenience:

1. Accuracy over assumptions.
2. Real community information over fabricated data.
3. Security over shortcuts.
4. Maintainability over unnecessary complexity.
5. Authentic design over generic AI-generated UI.
6. Working functionality over visual-only implementations.
7. Reusable architecture over duplicated code.
8. Verified results over unsupported completion claims.

The goal is to build a reliable, premium and long-term digital platform for Shree Umreth Khadayta Mitra Mandal.

Follow this document throughout development.

If a future instruction conflicts with these architectural requirements, identify the conflict and seek clarification before making a significant change.

## 2.6 MANDATORY PRODUCTION-GRADE CODE REQUIREMENTS

Every part of this application must be developed using production-grade engineering practices.

This is not a prototype, throwaway demo or visual-only project. The final application must be suitable for real-world usage by Shree Umreth Khadayta Mitra Mandal.

### A. Code Quality

- Write clean, readable, modular and maintainable code.
- Follow consistent naming conventions.
- Use reusable components and services.
- Avoid duplicated code and unnecessary complexity.
- Follow separation of concerns.
- Keep functions focused and reasonably small.
- Avoid deeply nested conditional logic.
- Avoid unnecessary global state.
- Remove unused imports, variables, dependencies and dead code.
- Never use placeholder implementations as finished functionality.
- Do not leave TODO comments for critical functionality while claiming a feature is complete.
- Avoid giant components and monolithic backend files.

### B. Production-Grade Backend

- Follow modular MVC architecture with a service layer.
- Implement centralized error handling.
- Validate all incoming requests.
- Use appropriate HTTP status codes.
- Implement authentication and authorization correctly.
- Enforce role-based permissions on backend endpoints.
- Prevent unauthorized data access.
- Use secure password hashing.
- Implement rate limiting for sensitive endpoints.
- Handle database failures gracefully.
- Avoid exposing internal server errors and stack traces in production.
- Implement proper logging.
- Use database indexes where appropriate.
- Prevent duplicate and inconsistent records.
- Implement safe database update and deletion operations.
- Use transactions or compensating cleanup where multi-step operations require consistency.

### C. Production-Grade Frontend

- Build reusable and maintainable React components.
- Implement proper loading, error, empty and success states.
- Handle API failures gracefully.
- Prevent duplicate form submissions.
- Implement form validation.
- Avoid hardcoded production data.
- Avoid exposing secrets.
- Prevent unauthorized admin access.
- Ensure responsive behaviour across devices.
- Optimize images and rendering.
- Avoid unnecessary API requests and excessive re-rendering.
- Maintain accessibility and keyboard usability.

### D. Database Integrity

- Define proper Mongoose schemas.
- Use field validation and appropriate constraints.
- Define indexes for frequently queried fields.
- Validate MongoDB references.
- Avoid storing unnecessary duplicate information.
- Handle concurrent updates safely where required.
- Protect important historical records from accidental deletion.
- Implement appropriate soft-deletion and archival strategies.
- Establish database backup and recovery procedures.

### E. Security Standards

- Never store plaintext passwords.
- Never expose API secrets or credentials.
- Never trust frontend-only validation.
- Never trust client-provided role or permission information.
- Validate uploaded files on the backend.
- Implement secure authentication and session handling.
- Configure CORS restrictively.
- Implement CSRF protection where applicable.
- Protect against common web vulnerabilities, including XSS, injection and broken access control.
- Apply appropriate HTTP security headers.
- Restrict sensitive administrative operations.
- Never log authentication tokens, passwords or secrets.

### F. Image Upload Reliability

- Validate image MIME types, formats and file sizes.
- Handle partial upload failures.
- Avoid orphaned Cloudinary assets.
- Avoid broken database references.
- Implement safe image replacement and deletion workflows.
- Do not delete an existing image until its replacement has been successfully uploaded and the database update can be completed safely.
- Use optimized image delivery.
- Keep Cloudinary credentials exclusively on the backend.

### G. Testing and Verification

Production-grade functionality must be tested, not merely implemented.

Use appropriate testing tools and frameworks.

Required testing categories:

- Unit testing.
- API integration testing.
- Authentication testing.
- Authorization and permission testing.
- Database operation testing.
- Image upload testing.
- Frontend component testing.
- Form validation testing.
- End-to-end testing for critical user journeys.

Add automated tests for critical business logic and security-sensitive functionality.

Run linting and production builds.

Never claim a test passed without executing it.

Never suppress failing tests simply to make the build pass.

### H. Error Handling and Observability

- Use centralized error handling.
- Return consistent API error responses.
- Log meaningful application events.
- Do not expose sensitive information in error messages.
- Distinguish operational errors from programming errors.
- Implement health-check endpoints.
- Monitor important backend failures.
- Make production debugging possible without exposing internal information to visitors.

### I. Performance and Scalability

- Use pagination for large datasets.
- Optimize database queries.
- Avoid unnecessary database requests.
- Use appropriate MongoDB indexes.
- Implement lazy loading for gallery images.
- Optimize images through Cloudinary.
- Avoid loading large datasets unnecessarily.
- Keep API response sizes reasonable.
- Design modules so they can evolve independently.
- Avoid premature complexity and unnecessary infrastructure.

### J. Environment and Deployment

- Maintain separate development and production configurations.
- Use environment variables for credentials.
- Never commit production secrets.
- Ensure production builds succeed.
- Verify frontend-backend communication after deployment.
- Verify database connectivity.
- Verify Cloudinary integration.
- Configure production CORS and authentication correctly.
- Establish backups and deployment recovery procedures.
- Never claim production readiness without completing the relevant verification.

### K. Definition of Production-Grade Completion

A feature is considered production-grade only when:

1. Its functionality is implemented.
2. Its backend integration works.
3. Its database operations are correct.
4. Authentication and authorization are enforced where required.
5. Input validation is implemented.
6. Error handling is implemented.
7. Loading and failure states are handled.
8. Relevant automated tests pass.
9. Existing functionality remains intact.
10. No critical security issue remains unresolved.

A visually complete screen is not a completed feature.

A working local demonstration is not automatically production-ready.

Do not mark a module as production-ready merely because its happy path works.

The agent must clearly report any untested areas, known limitations and unresolved issues.

**Non-negotiable principle: Build production-grade software from the beginning, not prototype code that requires a complete rewrite before deployment.**