package com.hostel.repository;

import com.hostel.entity.HostelStudent;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

@Repository
public interface HostelRepository extends JpaRepository<HostelStudent, Integer> {

    // Report: students who still owe fees
    List<HostelStudent> findByPendingFeesGreaterThan(BigDecimal amount);

    // Report: all occupants of a room
    List<HostelStudent> findByRoomNumber(String roomNumber);

    // Report: admissions between two dates (inclusive)
    List<HostelStudent> findByAdmissionDateBetween(LocalDate start, LocalDate end);
}
