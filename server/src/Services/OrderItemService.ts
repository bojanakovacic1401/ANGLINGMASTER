import { IOrderItemRepository } from "../Domain/repositories/IOrderItemRepository";
import { IOrderRepository } from "../Domain/repositories/IOrderRepository";
import { OrderItem } from "../Domain/models/OrderItem";
import { HttpError } from "../Middleware/errorMiddleware";

export class OrderItemService {
    public constructor(
        private orderItemRepository: IOrderItemRepository,
        private orderRepository: IOrderRepository
    ) {}

    public async getByOrderId(
        orderId: number,
        requesterUserId: number,
        isAdmin = false
    ): Promise<OrderItem[]> {
        if (!Number.isInteger(orderId) || orderId <= 0) {
            throw new HttpError(400, "Invalid order id.");
        }

        const order = await this.orderRepository.findById(orderId);

        if (!order) {
            throw new HttpError(404, "Order not found.");
        }

        // Returning 404 instead of 403 avoids leaking whether another user's order exists.
        if (!isAdmin && order.userId !== requesterUserId) {
            throw new HttpError(404, "Order not found.");
        }

        return this.orderItemRepository.findByOrderId(orderId);
    }
}
