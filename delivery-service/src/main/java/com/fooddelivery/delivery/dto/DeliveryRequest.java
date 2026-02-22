package com.fooddelivery.delivery.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class DeliveryRequest {
    private Long orderId;
    private Long restaurantId;
    private String deliveryAddress;
    private String customerPhone;
    private Double restaurantLatitude;
    private Double restaurantLongitude;
    private Double customerLatitude;
    private Double customerLongitude;
}
