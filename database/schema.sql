-- Optional: Hibernate (ddl-auto=update) creates this table automatically.
-- Run this file only if you prefer to create the schema by hand.
CREATE DATABASE IF NOT EXISTS hostel_db;
USE hostel_db;

CREATE TABLE IF NOT EXISTS HostelStudents (
    StudentID     INT            NOT NULL AUTO_INCREMENT PRIMARY KEY,
    StudentName   VARCHAR(100)   NOT NULL,
    RoomNumber    VARCHAR(10)    NOT NULL,
    AdmissionDate DATE           NOT NULL,
    TotalFees     DECIMAL(10,2)  NOT NULL,
    FeesPaid      DECIMAL(10,2)  NOT NULL,
    PendingFees   DECIMAL(10,2)  NOT NULL
);
