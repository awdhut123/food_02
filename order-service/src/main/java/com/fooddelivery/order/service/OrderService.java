package com.fooddelivery.order.service;

import com.fooddelivery.order.client.DeliveryServiceClient;
import com.fooddelivery.order.client.PaymentServiceClient;
import com.fooddelivery.order.dto.*;
import com.fooddelivery.order.entity.Order;
import com.fooddelivery.order.entity.OrderItem;
import com.fooddelivery.order.entity.OrderStatus;
import com.fooddelivery.order.event.OrderEvent;
import com.fooddelivery.order.exception.OrderNotFoundException;
import com.fooddelivery.order.kafka.OrderEventProducer;
import com.fooddelivery.order.repository.OrderRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Slf4j
public class OrderService {

    private final OrderRepository orderRepository;
    private final PaymentServiceClient paymentServiceClient;
    private final DeliveryServiceClient deliveryServiceClient;
    private final OrderEventProducer orderEventProducer;

    @Transactional
    public OrderResponse createOrder(Long userId, CreateOrderRequest request) {
        log.info("Creating order for user: {} at restaurant: {}", userId, request.getRestaurantId());

        // Create order
        Order order = Order.builder()
                .userId(userId)
                .restaurantId(request.getRestaurantId())
                .status(OrderStatus.CREATED)
                .deliveryAddress(request.getDeliveryAddress())
                .specialInstructions(request.getSpecialInstructions())
                .build();

        // Add order items
        BigDecimal totalAmount = BigDecimal.ZERO;
        for (OrderItemRequest itemRequest : request.getItems()) {
            BigDecimal itemPrice = BigDecimal.valueOf(10.00); // In real app, fetch from restaurant service
            BigDecimal subtotal = itemPrice.multiply(BigDecimal.valueOf(itemRequest.getQuantity()));
            
            OrderItem orderItem = OrderItem.builder()
                    .order(order)
                    .menuItemId(itemRequest.getMenuItemId())
                    .menuItemName(itemRequest.getMenuItemName())
                    .quantity(itemRequest.getQuantity())
                    .price(itemPrice)
                    .subtotal(subtotal)
                    .build();
            
            order.getOrderItems().add(orderItem);
            totalAmount = totalAmount.add(subtotal);
        }
        
        order.setTotalAmount(totalAmount);
        Order savedOrder = orderRepository.save(order);
        log.info("Order created with id: {}", savedOrder.getId());

        // Send order created event via Kafka (async notification)
        sendOrderEvent(savedOrder, "ORDER_CREATED");

        // Create Stripe Checkout Session via payment service
        String baseUrl = "http://localhost:5173";
        PaymentRequest paymentRequest = PaymentRequest.builder()
                .orderId(savedOrder.getId())
                .userId(userId)
                .amount(totalAmount)
                .paymentMethod(request.getPaymentMethod())
                .successUrl(baseUrl + "/payment-success?orderId=" + savedOrder.getId() + "&session_id={CHECKOUT_SESSION_ID}")
                .cancelUrl(baseUrl + "/payment-cancel?orderId=" + savedOrder.getId())
                .build();

        PaymentResponse paymentResponse = paymentServiceClient.createCheckoutSession(paymentRequest);
        log.info("Checkout session created for order: {} url: {}", savedOrder.getId(), paymentResponse.getCheckoutUrl());

        OrderResponse response = mapToResponse(savedOrder);
        response.setCheckoutUrl(paymentResponse.getCheckoutUrl());
        response.setSessionId(paymentResponse.getSessionId());
        return response;
    }

    public OrderResponse getOrderById(Long orderId) {
        Order order = orderRepository.findById(orderId)
                .orElseThrow(() -> new OrderNotFoundException("Order not found with id: " + orderId));
        return mapToResponse(order);
    }

    public List<OrderResponse> getOrdersByUserId(Long userId) {
        return orderRepository.findByUserIdOrderByCreatedAtDesc(userId).stream()
                .map(this::mapToResponse)
                .collect(Collectors.toList());
    }

    public List<OrderResponse> getAllOrders() {
        return orderRepository.findAll().stream()
                .map(this::mapToResponse)
                .collect(Collectors.toList());
    }

    public List<OrderResponse> getOrdersByRestaurantId(Long restaurantId) {
        return orderRepository.findByRestaurantId(restaurantId).stream()
                .map(this::mapToResponse)
                .collect(Collectors.toList());
    }

    @Transactional
    public OrderResponse confirmOrder(Long orderId) {
        Order order = orderRepository.findById(orderId)
                .orElseThrow(() -> new OrderNotFoundException("Order not found with id: " + orderId));

        if (order.getStatus() != OrderStatus.CREATED) {
            // Already paid or in another state
            return mapToResponse(order);
        }

        order.setStatus(OrderStatus.PAID);
        orderRepository.save(order);
        log.info("Order {} marked as PAID after payment", orderId);

        sendOrderEvent(order, "PAYMENT_SUCCESSFUL");

        return mapToResponse(order);
    }

    private static final java.util.Map<OrderStatus, java.util.Set<OrderStatus>> ALLOWED_TRANSITIONS = java.util.Map.of(
            OrderStatus.CREATED, java.util.Set.of(OrderStatus.PAID, OrderStatus.CANCELLED),
            OrderStatus.PAID, java.util.Set.of(OrderStatus.CONFIRMED, OrderStatus.CANCELLED),
            OrderStatus.CONFIRMED, java.util.Set.of(OrderStatus.PREPARING, OrderStatus.CANCELLED),
            OrderStatus.PREPARING, java.util.Set.of(OrderStatus.READY_FOR_PICKUP, OrderStatus.CANCELLED),
            OrderStatus.READY_FOR_PICKUP, java.util.Set.of(OrderStatus.OUT_FOR_DELIVERY),
            OrderStatus.OUT_FOR_DELIVERY, java.util.Set.of(OrderStatus.DELIVERED),
            OrderStatus.DELIVERED, java.util.Set.of(),
            OrderStatus.CANCELLED, java.util.Set.of()
    );

    @Transactional
    public OrderResponse updateOrderStatus(Long orderId, OrderStatus newStatus) {
        Order order = orderRepository.findById(orderId)
                .orElseThrow(() -> new OrderNotFoundException("Order not found with id: " + orderId));

        // Validate status transition
        java.util.Set<OrderStatus> allowed = ALLOWED_TRANSITIONS.getOrDefault(order.getStatus(), java.util.Set.of());
        if (!allowed.contains(newStatus)) {
            throw new IllegalStateException(
                    "Cannot transition from " + order.getStatus() + " to " + newStatus);
        }

        order.setStatus(newStatus);
        Order updatedOrder = orderRepository.save(order);
        log.info("Order {} status updated to: {}", orderId, newStatus);

        // Send status update event
        sendOrderEvent(updatedOrder, "ORDER_STATUS_UPDATED");

        if (newStatus == OrderStatus.DELIVERED) {
            sendOrderEvent(updatedOrder, "ORDER_DELIVERED");
        }

        // When restaurant marks order as READY_FOR_PICKUP, create delivery record
        if (newStatus == OrderStatus.READY_FOR_PICKUP) {
            try {
                DeliveryRequest deliveryRequest = DeliveryRequest.builder()
                        .orderId(order.getId())
                        .restaurantId(order.getRestaurantId())
                        .deliveryAddress(order.getDeliveryAddress())
                        .build();
                DeliveryResponse deliveryResponse = deliveryServiceClient.assignDelivery(deliveryRequest);
                log.info("Delivery created for order: {} with status: {}", orderId, deliveryResponse.getStatus());
            } catch (Exception e) {
                log.error("Failed to create delivery for order {}: {}", orderId, e.getMessage());
            }
        }

        return mapToResponse(updatedOrder);
    }

    @Transactional
    public OrderResponse cancelOrder(Long orderId) {
        Order order = orderRepository.findById(orderId)
                .orElseThrow(() -> new OrderNotFoundException("Order not found with id: " + orderId));

        java.util.Set<OrderStatus> allowed = ALLOWED_TRANSITIONS.getOrDefault(order.getStatus(), java.util.Set.of());
        if (!allowed.contains(OrderStatus.CANCELLED)) {
            throw new IllegalStateException("Cannot cancel order in current status: " + order.getStatus());
        }

        order.setStatus(OrderStatus.CANCELLED);
        Order cancelledOrder = orderRepository.save(order);
        log.info("Order {} cancelled", orderId);

        sendOrderEvent(cancelledOrder, "ORDER_CANCELLED");

        return mapToResponse(cancelledOrder);
    }

    private void sendOrderEvent(Order order, String eventType) {
        OrderEvent event = OrderEvent.builder()
                .eventType(eventType)
                .orderId(order.getId())
                .userId(order.getUserId())
                .restaurantId(order.getRestaurantId())
                .orderStatus(order.getStatus().name())
                .totalAmount(order.getTotalAmount())
                .deliveryAddress(order.getDeliveryAddress())
                .timestamp(LocalDateTime.now())
                .build();
        
        orderEventProducer.sendOrderEvent(event);
    }

    private OrderResponse mapToResponse(Order order) {
        List<OrderItemResponse> items = order.getOrderItems().stream()
                .map(item -> OrderItemResponse.builder()
                        .id(item.getId())
                        .menuItemId(item.getMenuItemId())
                        .menuItemName(item.getMenuItemName())
                        .quantity(item.getQuantity())
                        .price(item.getPrice())
                        .subtotal(item.getSubtotal())
                        .build())
                .collect(Collectors.toList());

        return OrderResponse.builder()
                .id(order.getId())
                .userId(order.getUserId())
                .restaurantId(order.getRestaurantId())
                .status(order.getStatus())
                .totalAmount(order.getTotalAmount())
                .deliveryAddress(order.getDeliveryAddress())
                .specialInstructions(order.getSpecialInstructions())
                .items(items)
                .createdAt(order.getCreatedAt())
                .updatedAt(order.getUpdatedAt())
                .build();
    }
}
