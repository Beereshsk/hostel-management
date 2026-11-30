# Hostel Management System

Spring Boot REST API + Bootstrap 5 / Vanilla JavaScript frontend, backed by MySQL (Spring Data JPA).

## Screenshots

Click any screenshot to open the full-size image on GitHub.

| Screen | Preview | Open image |
|---|---|---|
| Students dashboard | ![Students dashboard](docs/screenshots/students-dashboard.png) | [Open students-dashboard.png](docs/screenshots/students-dashboard.png) |
| Add student form | ![Add student form](docs/screenshots/add-student-form.png) | [Open add-student-form.png](docs/screenshots/add-student-form.png) |
| All students report | ![All students report](docs/screenshots/reports-all-students.png) | [Open reports-all-students.png](docs/screenshots/reports-all-students.png) |
| Pending fees report | ![Pending fees report](docs/screenshots/reports-pending-fees.png) | [Open reports-pending-fees.png](docs/screenshots/reports-pending-fees.png) |
| Room occupants report | ![Room occupants report](docs/screenshots/reports-room-occupants.png) | [Open reports-room-occupants.png](docs/screenshots/reports-room-occupants.png) |
| Admissions report | ![Admissions report](docs/screenshots/reports-admissions.png) | [Open reports-admissions.png](docs/screenshots/reports-admissions.png) |
| Print / Save as PDF preview | ![Report print preview](docs/screenshots/report-print-preview.png) | [Open report-print-preview.png](docs/screenshots/report-print-preview.png) |

```
Browser (static/index.html + app.js, fetch API)
   -> HostelController   (REST, /api/v1/hostelstudents)
   -> HostelService      (validation + PendingFees = TotalFees - FeesPaid)
   -> HostelRepository   (Spring Data JPA)
   -> MySQL table HostelStudents
```

## Requirements
- JDK 17+
- Maven 3.8+ (or open the folder in IntelliJ / Eclipse / VS Code and run `HostelManagementApplication`)
- MySQL 8 running locally (not needed for the H2 demo mode)

## Run with MySQL
1. Start MySQL. The database `hostel_db` is created automatically.
2. Set your credentials, either by editing `src/main/resources/application.properties`
   or with environment variables (defaults: `root` / `root`):
   ```
   DB_USERNAME=root
   DB_PASSWORD=your_password
   DB_URL=jdbc:mysql://localhost:3306/hostel_db?createDatabaseIfNotExist=true&useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=UTC
   ```
3. Start the app:
   ```
   mvn spring-boot:run
   ```
4. Open http://localhost:8080

The table is created by Hibernate on first start. `database/schema.sql` and
`database/sample-data.sql` are there if you want to create it by hand or load demo rows.

## Quick demo without MySQL (H2 in memory)
```
mvn spring-boot:run -Dspring-boot.run.profiles=h2
```
Data is lost when the app stops.

## Run the tests
```
mvn test
```

## Database (MySQL)
Table `HostelStudents`: StudentID (INT, PK, AUTO_INCREMENT), StudentName (VARCHAR 100, NOT NULL),
RoomNumber (VARCHAR 10, NOT NULL), AdmissionDate (DATE, NOT NULL), FeesPaid (DECIMAL 10,2, NOT NULL),
PendingFees (DECIMAL 10,2, NOT NULL).
One extra column, `TotalFees` (DECIMAL 10,2, NOT NULL), is stored so PendingFees can be recalculated
when a record is edited (the spec note allows this).

## REST API  (base path `/api/v1/hostelstudents`)

| Operation | Method | Path | Input | Output | Status |
|---|---|---|---|---|---|
| StudentAdd | POST | /api/v1/hostelstudents | JSON body | HostelStudentDTO | 201 |
| StudentDisplay | GET | /api/v1/hostelstudents | - | List of DTO | 200 |
| StudentGetById | GET | /api/v1/hostelstudents/{id} | id | DTO | 200 |
| StudentUpdate | PUT | /api/v1/hostelstudents/{id} | id + JSON body | DTO | 200 |
| StudentDelete | DELETE | /api/v1/hostelstudents/{id} | id | - | 204 |
| Rep: Pending | GET | /api/v1/hostelstudents/reports/pendingfees | - | List of DTO | 200 |
| Rep: Room | GET | /api/v1/hostelstudents/reports/room?roomNo=A-101 | roomNo | List of DTO | 200 |
| Rep: DateRange | GET | /api/v1/hostelstudents/reports/admissions?start=2026-06-01&end=2026-07-31 | start, end | List of DTO | 200 |

Also accepted: `/api/v1/hostel-students` and `/reports/pending-fees` (the spellings used in the overview document).
Errors return `400` (validation, bad dates, paid > total) or `404` (unknown id) with a JSON body
`{ timestamp, status, error, message, errors{field: message} }`.

### Example request
```
curl -X POST http://localhost:8080/api/v1/hostelstudents \
  -H "Content-Type: application/json" \
  -d '{"studentName":"Asha Rao","roomNumber":"A-101","admissionDate":"2026-06-15","totalFees":60000,"feesPaid":45000}'
```
Response (201): `pendingFees` is calculated as `15000.00`.

### Validation rules
- studentName: required, max 100 characters
- roomNumber: required, format `101`, `A101` or `A-101` (saved in upper case)
- admissionDate: required, `yyyy-MM-dd`
- totalFees / feesPaid: required, not negative, max 2 decimals
- feesPaid must not exceed totalFees; pendingFees is always calculated by the server

## Frontend features
- Sidebar layout with two pages: **Students** and **Reports**
- Dashboard: residents, rooms in use, fees collected, fees pending and a collection progress bar
- Add / edit form with live pending-fee preview and inline validation
- Search by name, room or ID
- Delete warning: a red dialog that lists the students, warns when fees are still pending, and needs a tick before "Delete permanently" is enabled
- Select several rows and delete them together (same warning)
- Reports page: All students, Pending fees, Room occupants, Admissions between dates
  - Generated report with totals, **Download CSV** (opens in Excel) and **Print / Save as PDF**
- Success and error toasts for every action

## Submission checklist
- [x] UI screenshots in `docs/screenshots/`: students dashboard, add student form, all four reports, and print preview (linked above)
- [ ] Add screenshots of MySQL rows (`SELECT * FROM HostelStudents;`) and a Postman/curl run
- [ ] Meaningful Git commits (`git init`, `git add .`, `git commit -m "..."`)
- [ ] Update DB credentials in `application.properties` for the lab machine
