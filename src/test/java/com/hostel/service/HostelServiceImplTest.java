package com.hostel.service;

import com.hostel.dto.HostelStudentDTO;
import com.hostel.exception.BadRequestException;
import com.hostel.repository.HostelRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.time.LocalDate;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class HostelServiceImplTest {

    @Mock
    private HostelRepository repository;

    @InjectMocks
    private HostelServiceImpl service;

    private HostelStudentDTO sample(String total, String paid) {
        HostelStudentDTO dto = new HostelStudentDTO();
        dto.setStudentName("Asha Rao");
        dto.setRoomNumber("a-101");
        dto.setAdmissionDate(LocalDate.of(2026, 6, 15));
        dto.setTotalFees(new BigDecimal(total));
        dto.setFeesPaid(new BigDecimal(paid));
        return dto;
    }

    @Test
    void addStudent_usesFixedFeeCalculatesPendingAndNormalizesRoom() {
        when(repository.save(any())).thenAnswer(inv -> inv.getArgument(0));

        HostelStudentDTO result = service.addStudent(sample("20000.00", "15000.00"));

        assertEquals(0, new BigDecimal("30000.00").compareTo(result.getPendingFees()));
        assertEquals(0, new BigDecimal("45000.00").compareTo(result.getTotalFees()));
        assertEquals("A-101", result.getRoomNumber());
    }

    @Test
    void addStudent_rejectsPaidGreaterThanFixedTotal() {
        assertThrows(BadRequestException.class, () -> service.addStudent(sample("100000", "45001")));
    }

    @Test
    void admissionsReport_rejectsReversedDateRange() {
        assertThrows(BadRequestException.class,
                () -> service.getAdmissionsReport(LocalDate.of(2026, 8, 1), LocalDate.of(2026, 7, 1)));
    }
}
