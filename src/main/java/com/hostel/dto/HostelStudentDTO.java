package com.hostel.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.time.LocalDate;

/**
 * Request/response payload. pendingFees is calculated by the service layer,
 * so it is read-only (ignored if a client sends it).
 */
public class HostelStudentDTO {

    private Integer studentId;

    @NotBlank(message = "Student name is required")
    @Size(max = 100, message = "Student name must be at most 100 characters")
    @Pattern(regexp = "^[\\p{L}]+(?:[ '-][\\p{L}]+)*$", message = "Student name must contain letters only (spaces, hyphens and apostrophes are allowed)")
    private String studentName;

    @NotBlank(message = "Room number is required")
    @Pattern(regexp = "^[A-Za-z]{0,2}-?\\d{1,4}$",
            message = "Room number must look like 101, A101 or A-101")
    private String roomNumber;

    @NotNull(message = "Admission date is required")
    private LocalDate admissionDate;

    @NotNull(message = "Total fees is required")
    @DecimalMin(value = "0.00", message = "Total fees cannot be negative")
    @Digits(integer = 8, fraction = 2, message = "Total fees allows up to 8 digits and 2 decimals")
    private BigDecimal totalFees;

    @NotNull(message = "Fees paid is required")
    @DecimalMin(value = "0.00", message = "Fees paid cannot be negative")
    @Digits(integer = 8, fraction = 2, message = "Fees paid allows up to 8 digits and 2 decimals")
    private BigDecimal feesPaid;

    @JsonProperty(access = JsonProperty.Access.READ_ONLY)
    private BigDecimal pendingFees;

    public HostelStudentDTO() {
    }

    public Integer getStudentId() { return studentId; }
    public void setStudentId(Integer studentId) { this.studentId = studentId; }

    public String getStudentName() { return studentName; }
    public void setStudentName(String studentName) { this.studentName = studentName; }

    public String getRoomNumber() { return roomNumber; }
    public void setRoomNumber(String roomNumber) { this.roomNumber = roomNumber; }

    public LocalDate getAdmissionDate() { return admissionDate; }
    public void setAdmissionDate(LocalDate admissionDate) { this.admissionDate = admissionDate; }

    public BigDecimal getTotalFees() { return totalFees; }
    public void setTotalFees(BigDecimal totalFees) { this.totalFees = totalFees; }

    public BigDecimal getFeesPaid() { return feesPaid; }
    public void setFeesPaid(BigDecimal feesPaid) { this.feesPaid = feesPaid; }

    public BigDecimal getPendingFees() { return pendingFees; }
    public void setPendingFees(BigDecimal pendingFees) { this.pendingFees = pendingFees; }
}
