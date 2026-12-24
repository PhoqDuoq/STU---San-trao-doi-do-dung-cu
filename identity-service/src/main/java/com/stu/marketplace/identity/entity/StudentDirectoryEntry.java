package com.stu.marketplace.identity.entity;

import jakarta.persistence.*;
import lombok.*;

/**
 * Hồ sơ sinh viên của trường dùng để tự điền họ tên/MSSV khi đăng ký.
 * shortcut: bảng nội bộ thay cho API tra cứu sinh viên của STU (chưa có), nhập từ danh sách phòng CTSV; khi trường cấp API thì đổi StudentDirectoryRepository sang gọi API.
 */
@Entity
@Table(name = "student_directory")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class StudentDirectoryEntry {

    @Id
    @Column(name = "student_code", length = 32)
    private String studentCode;

    @Column(name = "full_name", nullable = false, length = 150)
    private String fullName;
}
