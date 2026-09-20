import { IOrderItemRepository } from "../Domain/repositories/IOrderItemRepository";
import { OrderItem } from "../Domain/models/OrderItem";
import { HttpError } from "../Middleware/errorMiddleware";

export class OrderItemService {

    public constructor(
        private orderItemRepository: IOrderItemRepository
    ) {}

    public async getByOrderId(
        orderId: number
    ): Promise<OrderItem[]> {

        if (
            !Number.isInteger(orderId) ||
            orderId <= 0
        ) {
            throw new HttpError(400, "Invalid order id.");
        }

        return this.orderItemRepository.findByOrderId(
            orderId
        );
    }
}