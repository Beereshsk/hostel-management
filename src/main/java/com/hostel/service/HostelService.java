package com.hostel.service;

import com.hostel.dto.HostelStudentDTO;

import java.time.LocalDate;
import java.util.List;

/** Layer 2 - business logic for managing room occupancy and fee records. */
public interface HostelService {

    HostelStudentDTO addStudent(HostelStudentDTO dto);

    List<HostelStudentDTO> getAllStudents();

    HostelStudentDTO getStudentById(Integer id);

    HostelStudentDTO updateStudent(Integer id, HostelStudentDTO dto);

    void deleteStudent(Integer id);

    List<HostelStudentDTO> getPendingFeesReport();

    List<HostelStudentDTO> getRoomReport(String roomNo);

    List<HostelStudentDTO> getAdmissionsReport(LocalDate start, LocalDate end);
}
