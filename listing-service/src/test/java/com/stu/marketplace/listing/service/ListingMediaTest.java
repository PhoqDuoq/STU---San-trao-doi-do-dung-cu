package com.stu.marketplace.listing.service;

import com.stu.marketplace.common.exception.AppException;
import com.stu.marketplace.listing.dto.ListingImageDto;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.mock.web.MockMultipartFile;

import java.nio.file.Path;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class ListingMediaTest {

    @TempDir
    Path dir;

    private static ListingImageDto item(String key, String mime, int order) {
        return ListingImageDto.builder().storageKey(key).mimeType(mime).sortOrder(order).build();
    }

    @Test
    void storesVideoAndLoadsItBack() throws Exception {
        ListingMediaService media = new ListingMediaService(dir.toString());
        String url = media.storeVideo(new MockMultipartFile("file", "a.mp4", "video/mp4", new byte[]{1, 2, 3}));

        assertTrue(ListingMediaService.isStoredVideoUrl(url));
        String name = url.substring(ListingMediaService.PUBLIC_PREFIX.length());
        assertArrayEquals(new byte[]{1, 2, 3}, media.load(name).getContentAsByteArray());
        assertEquals("video/mp4", ListingMediaService.contentType(name));
    }

    @Test
    void rejectsNonVideoAndPathTraversal() {
        ListingMediaService media = new ListingMediaService(dir.toString());
        assertThrows(AppException.class, () -> media.storeVideo(new MockMultipartFile("file", "x.html", "text/html", new byte[]{1})));
        assertThrows(AppException.class, () -> media.load("../application.yml"));
        assertFalse(ListingMediaService.isStoredVideoUrl("https://evil.example/x.mp4"));
    }

    @Test
    void storesDataUrlImageAsFileAndKeepsStoredUrl() throws Exception {
        ListingMediaService media = new ListingMediaService(dir.toString());
        String url = media.storeImage("data:image/png;base64,AQID");

        String name = url.substring(ListingMediaService.PUBLIC_PREFIX.length());
        assertArrayEquals(new byte[]{1, 2, 3}, media.load(name).getContentAsByteArray());
        assertEquals("image/png", ListingMediaService.contentType(name));
        assertEquals(url, media.storeImage(url), "sửa tin gửi lại đường dẫn cũ thì giữ nguyên");
        assertFalse(ListingMediaService.isStoredVideoUrl(url), "ảnh không được khai là video");
        media.deleteIfStored(url);
        assertThrows(AppException.class, () -> media.load(name));
    }

    @Test
    void rejectsBadImages() {
        ListingMediaService media = new ListingMediaService(dir.toString());
        String tooBig = "data:image/jpeg;base64," + "A".repeat((int) (ListingMediaService.MAX_IMAGE_BYTES / 3 * 4) + 8);
        for (String bad : List.of("data:image/svg+xml;base64,AQID", "data:text/html;base64,AQID", "data:image/png;base64,***", "data:image/png,abc", tooBig)) {
            assertThrows(AppException.class, () -> media.storeImage(bad));
        }
    }

    @Test
    void validateMediaRules() {
        String video = ListingMediaService.PUBLIC_PREFIX + "123e4567-e89b-12d3-a456-426614174000.mp4";
        ListingService.validateMedia(List.of(item("data:image/jpeg;base64,x", "image/jpeg", 0), item(video, "video/mp4", 1)));

        // Video đứng đầu thì không làm ảnh bìa được.
        assertThrows(AppException.class, () -> ListingService.validateMedia(List.of(item(video, "video/mp4", 0), item("data:image/jpeg;base64,x", "image/jpeg", 1))));
        // Video phải là file do server lưu.
        assertThrows(AppException.class, () -> ListingService.validateMedia(List.of(item("data:image/jpeg;base64,x", "image/jpeg", 0), item("https://x/y.mp4", "video/mp4", 1))));
        // Tối đa 1 video.
        assertThrows(AppException.class, () -> ListingService.validateMedia(List.of(item("data:image/jpeg;base64,x", "image/jpeg", 0), item(video, "video/mp4", 1), item(video, "video/mp4", 2))));
    }
}
