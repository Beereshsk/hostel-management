package com.hostel.controller;

import com.hostel.dto.HostelStudentDTO;
import com.hostel.service.HostelService;
import jakarta.validation.Valid;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;

/**
 * Layer 1 - REST endpoints.
 * Base path follows the spec table (/api/v1/hostelstudents); the hyphenated
 * form (/api/v1/hostel-students) used in the overview document also works.
 */
@RestController
@RequestMapping({"/api/v1/hostelstudents", "/api/v1/hostel-students"})
public class HostelController {

    private final HostelService service;

    public HostelController(HostelService service) {
        this.service = service;
    }

    // ------------------------------------------------------------------ CRUD

    @PostMapping
    public ResponseEntity<HostelStudentDTO> studentAdd(@Valid @RequestBody HostelStudentDTO dto) {
        return ResponseEntity.status(HttpStatus.CREATED).body(service.addStudent(dto));
    }

    @GetMapping
    public ResponseEntity<List<HostelStudentDTO>> studentDisplay() {
        return ResponseEntity.ok(service.getAllStudents());
    }

    @GetMapping("/{id}")
    public ResponseEntity<HostelStudentDTO> studentGetById(@PathVariable Integer id) {
        return ResponseEntity.ok(service.getStudentById(id));
    }

    @PutMapping("/{id}")
    public ResponseEntity<HostelStudentDTO> studentUpdate(@PathVariable Integer id,
                                                          @Valid @RequestBody HostelStudentDTO dto) {
        return ResponseEntity.ok(service.updateStudent(id, dto));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> studentDelete(@PathVariable Integer id) {
        service.deleteStudent(id);
        return ResponseEntity.noContent().build();
    }

    // --------------------------------------------------------------- Reports

    @GetMapping({"/reports/pendingfees", "/reports/pending-fees"})
    public ResponseEntity<List<HostelStudentDTO>> reportPending() {
        return ResponseEntity.ok(service.getPendingFeesReport());
    }

    @GetMapping("/reports/room")
    public ResponseEntity<List<HostelStudentDTO>> reportRoom(@RequestParam("roomNo") String roomNo) {
        return ResponseEntity.ok(service.getRoomReport(roomNo));
    }

    @GetMapping("/reports/admissions")
    public ResponseEntity<List<HostelStudentDTO>> reportDateRange(
            @RequestParam("start") @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate start,
            @RequestParam("end") @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate end) {
        return ResponseEntity.ok(service.getAdmissionsReport(start, end));
    }
}
