package com.hostel.service;

import com.hostel.dto.HostelStudentDTO;
import com.hostel.entity.HostelStudent;
import com.hostel.exception.BadRequestException;
import com.hostel.exception.ResourceNotFoundException;
import com.hostel.repository.HostelRepository;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

@Service
@Transactional
public class HostelServiceImpl implements HostelService {

    private final HostelRepository repository;

    public HostelServiceImpl(HostelRepository repository) {
        this.repository = repository;
    }

    @Override
    public HostelStudentDTO addStudent(HostelStudentDTO dto) {
        HostelStudent student = new HostelStudent();
        applyChanges(student, dto);
        return toDto(repository.save(student));
    }

    @Override
    @Transactional(readOnly = true)
    public List<HostelStudentDTO> getAllStudents() {
        return repository.findAll(Sort.by("studentId")).stream().map(this::toDto).toList();
    }

    @Override
    @Transactional(readOnly = true)
    public HostelStudentDTO getStudentById(Integer id) {
        return toDto(findOrThrow(id));
    }

    @Override
    public HostelStudentDTO updateStudent(Integer id, HostelStudentDTO dto) {
        HostelStudent student = findOrThrow(id);
        applyChanges(student, dto);
        return toDto(repository.save(student));
    }

    @Override
    public void deleteStudent(Integer id) {
        repository.delete(findOrThrow(id));
    }

    @Override
    @Transactional(readOnly = true)
    public List<HostelStudentDTO> getPendingFeesReport() {
        return repository.findByPendingFeesGreaterThan(BigDecimal.ZERO).stream().map(this::toDto).toList();
    }

    @Override
    @Transactional(readOnly = true)
    public List<HostelStudentDTO> getRoomReport(String roomNo) {
        if (roomNo == null || roomNo.isBlank()) {
            throw new BadRequestException("Room number is required");
        }
        return repository.findByRoomNumber(normalizeRoom(roomNo)).stream().map(this::toDto).toList();
    }

    @Override
    @Transactional(readOnly = true)
    public List<HostelStudentDTO> getAdmissionsReport(LocalDate start, LocalDate end) {
        if (start.isAfter(end)) {
            throw new BadRequestException("Start date must not be after end date");
        }
        return repository.findByAdmissionDateBetween(start, end).stream().map(this::toDto).toList();
    }

    // ---------------------------------------------------------------- helpers

    private HostelStudent findOrThrow(Integer id) {
        return repository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Student not found with id " + id));
    }

    /** Business rules: non-negative fees, paid <= total, PendingFees = TotalFees - FeesPaid. */
    private void applyChanges(HostelStudent student, HostelStudentDTO dto) {
        BigDecimal total = dto.getTotalFees();
        BigDecimal paid = dto.getFeesPaid();

        if (total.signum() < 0 || paid.signum() < 0) {
            throw new BadRequestException("Fee values cannot be negative");
        }
        if (paid.compareTo(total) > 0) {
            throw new BadRequestException("Fees paid cannot be greater than total fees");
        }

        String room = normalizeRoom(dto.getRoomNumber());
        if (!room.matches("(?:[1-9]|[1-4][0-9]|50)")) {
            throw new BadRequestException("Room number must be between 1 and 50");
        }
        long occupants = repository.findByRoomNumber(room).stream()
                .filter(existing -> !existing.getStudentId().equals(student.getStudentId()))
                .count();
        if (occupants >= 4) {
            throw new BadRequestException("Room " + room + " is full (maximum 4 students)");
        }

        student.setStudentName(dto.getStudentName().trim());
        student.setRoomNumber(room);
        student.setAdmissionDate(dto.getAdmissionDate());
        student.setTotalFees(total);
        student.setFeesPaid(paid);
        student.setPendingFees(total.subtract(paid));
    }

    private String normalizeRoom(String room) {
        return room.trim().toUpperCase();
    }

    private HostelStudentDTO toDto(HostelStudent s) {
        HostelStudentDTO dto = new HostelStudentDTO();
        dto.setStudentId(s.getStudentId());
        dto.setStudentName(s.getStudentName());
        dto.setRoomNumber(s.getRoomNumber());
        dto.setAdmissionDate(s.getAdmissionDate());
        dto.setTotalFees(s.getTotalFees());
        dto.setFeesPaid(s.getFeesPaid());
        dto.setPendingFees(s.getPendingFees());
        return dto;
    }
}
