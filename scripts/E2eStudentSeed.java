import java.sql.DriverManager;

/** Thêm sinh viên vào student_directory cho e2e (python không có driver MySQL). Đối số: url user password MSSV:HọTên... */
public class E2eStudentSeed {
    public static void main(String[] a) throws Exception {
        try (var c = DriverManager.getConnection(a[0], a[1], a[2]);
             var st = c.prepareStatement("INSERT IGNORE INTO student_directory (student_code, full_name) VALUES (?, ?)")) {
            for (int i = 3; i < a.length; i++) {
                String[] p = a[i].split(":", 2);
                st.setString(1, p[0]);
                st.setString(2, p[1]);
                st.executeUpdate();
            }
        }
    }
}
