package com.stu.marketplace.interaction.service;

import com.stu.marketplace.common.exception.AppException;
import com.stu.marketplace.interaction.entity.MessageType;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.mock.web.MockMultipartFile;

import java.nio.file.Files;
import java.nio.file.Path;

import static org.junit.jupiter.api.Assertions.*;

class ChatFileServiceTest {

    @TempDir Path dir;
    private ChatFileService files;

    @BeforeEach
    void setUp() {
        files = new ChatFileService(dir.toString());
    }

    private static MockMultipartFile file(String name, byte[] bytes) {
        return new MockMultipartFile("file", name, "text/html", bytes);
    }

    @Test
    void storesUnderAServerNameAndGivesBackTheOriginalOne() throws Exception {
        ChatFileService.Stored doc = files.store(file("..\\..\\Bài tập/Đề cương.pdf", "%PDF".getBytes()));
        assertEquals(MessageType.FILE, doc.type());
        assertEquals("Đề cương.pdf", ChatFileService.visibleContent(doc.type(), doc.content()));
        ChatFileService.Download got = files.load(doc.content());
        assertEquals("Đề cương.pdf", got.name());
        assertEquals("application/octet-stream", got.contentType());
        assertArrayEquals("%PDF".getBytes(), got.resource().getContentAsByteArray());
        try (var stored = Files.list(dir)) { assertEquals(1, stored.count()); }

        ChatFileService.Stored image = files.store(file("anh.jpg", "GIF89a....".getBytes())); // loại thật, không theo đuôi
        assertEquals(MessageType.IMAGE, image.type());
        assertEquals("image/gif", files.load(image.content()).contentType());
    }

    @Test
    void rejectsUnsafeOrOversizedFilesAndForgedPaths() {
        for (String bad : new String[]{"virus.exe", "trang.html", "anh.svg", "gia.png", "khongduoi"}) {
            assertThrows(AppException.class, () -> files.store(file(bad, "<script>".getBytes())), bad);
        }
        assertThrows(AppException.class, () -> files.store(file("a.pdf", new byte[0])));
        assertThrows(AppException.class, () -> files.store(file("a.pdf", new byte[(int) ChatFileService.MAX_BYTES + 1])));
        for (String bad : new String[]{"../../.env/x", "x", "tin chữ"}) assertThrows(AppException.class, () -> files.load(bad), bad);
    }
}
