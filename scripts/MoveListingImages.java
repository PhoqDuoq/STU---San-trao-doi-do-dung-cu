import java.nio.file.Files;
import java.nio.file.Path;
import java.sql.DriverManager;
import java.util.Base64;
import java.util.Map;
import java.util.UUID;

/**
 * Chuyển ảnh tin đăng cũ (base64 trong listing_images.storage_key) ra file như ảnh mới; chạy lại nhiều lần không sao.
 * Tắt listing-service rồi chạy ở thư mục gốc dự án: java -cp mysql-connector-j.jar scripts/MoveListingImages.java url user password uploads/listing-media
 */
public class MoveListingImages {
    public static void main(String[] a) throws Exception {
        var types = Map.of("image/jpeg", "jpg", "image/png", "png", "image/webp", "webp", "image/gif", "gif");
        Path dir = Files.createDirectories(Path.of(a[3]));
        int moved = 0, skipped = 0;
        try (var c = DriverManager.getConnection(a[0], a[1], a[2]);
             var ids = c.createStatement().executeQuery("SELECT id FROM listing_images WHERE storage_key LIKE 'data:%'");
             var read = c.prepareStatement("SELECT storage_key FROM listing_images WHERE id = ?");
             var write = c.prepareStatement("UPDATE listing_images SET storage_key = ? WHERE id = ? AND storage_key LIKE 'data:%'")) {
            while (ids.next()) {
                read.setLong(1, ids.getLong(1));
                String data;
                try (var row = read.executeQuery()) {
                    row.next();
                    data = row.getString(1);
                }
                int comma = data.indexOf(";base64,");
                String ext = comma < 0 ? null : types.get(data.substring("data:".length(), comma));
                if (ext == null) {
                    System.out.println("Bỏ qua ảnh " + ids.getLong(1) + ": định dạng lạ");
                    skipped++;
                    continue;
                }
                // Ghi file xong mới sửa DB: hỏng giữa chừng thì ảnh vẫn còn trong DB.
                String name = UUID.randomUUID() + "." + ext;
                Files.write(dir.resolve(name), Base64.getDecoder().decode(data.substring(comma + ";base64,".length())));
                write.setString(1, "/api/v1/listings/media/" + name);
                write.setLong(2, ids.getLong(1));
                write.executeUpdate();
                moved++;
            }
        }
        System.out.println("Đã chuyển " + moved + " ảnh, bỏ qua " + skipped);
    }
}
