package com.stu.marketplace.identity.client;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

class GeoIpClientTest {

    @Test
    void onlyRealIpAddressesAreLookedUp() {
        assertEquals("113.161.12.34", GeoIpClient.lookupTarget("113.161.12.34"));
        assertEquals("2001:db8::1", GeoIpClient.lookupTarget("2001:db8::1"));
        for (String local : new String[]{"127.0.0.1", "192.168.1.5", "10.0.0.2", "0:0:0:0:0:0:0:1"}) assertEquals("", GeoIpClient.lookupTarget(local));
        for (String bad : new String[]{null, "", "unknown", "evil.com", "../x", "999.1.1.1", "1.2.3.4/x"}) assertNull(GeoIpClient.lookupTarget(bad), bad);
    }

    @Test
    void placeIsVietnameseAndNullWhenLookupFails() throws Exception {
        ObjectMapper json = new ObjectMapper();
        assertEquals("TP. Hồ Chí Minh, Việt Nam", GeoIpClient.place(json.readTree("{\"success\":true,\"city\":\"Ho Chi Minh City\",\"country_code\":\"VN\"}")));
        assertEquals("Việt Nam", GeoIpClient.place(json.readTree("{\"success\":true,\"city\":null,\"country_code\":\"VN\"}")));
        assertNull(GeoIpClient.place(json.readTree("{\"success\":false}")));
        assertNull(GeoIpClient.place(null));
    }
}
