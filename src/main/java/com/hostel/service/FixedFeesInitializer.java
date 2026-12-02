package com.hostel.service;

import com.hostel.entity.HostelStudent;
import com.hostel.repository.HostelRepository;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.List;

/** Normalizes existing rows to the fixed fee while preserving recorded payments. */
@Component
public class FixedFeesInitializer implements ApplicationRunner {

    private final HostelRepository repository;

    public FixedFeesInitializer(HostelRepository repository) {
        this.repository = repository;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        BigDecimal fixedFee = HostelServiceImpl.FIXED_TOTAL_FEES;
        List<HostelStudent> students = repository.findAll();
        students.forEach(student -> {
            student.setTotalFees(fixedFee);
            student.setPendingFees(fixedFee.subtract(student.getFeesPaid()).max(BigDecimal.ZERO));
        });
        repository.saveAll(students);
    }
}
