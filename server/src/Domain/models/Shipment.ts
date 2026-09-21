import { ShipmentStatus } from "../enums/Shipping";

export class Shipment {
    public constructor(
        public id: number = 0,
        public orderId: number = 0,
        public provider: string = "manual",
        public providerShipmentId: string | null = null,
        public carrier: string = "",
        public trackingNumber: string = "",
        public trackingUrl: string | null = null,
        public cashOnDeliveryAmount: string = "0.00",
        public currency: string = "RSD",
        public status: ShipmentStatus = ShipmentStatus.LABEL_CREATED,
        public isCurrent: boolean = true,
        public lastEventAt: Date | null = null,
        public shippedAt: Date | null = null,
        public deliveredAt: Date | null = null,
        public cancelledAt: Date | null = null,
        public createdAt: Date | null = null,
        public updatedAt: Date | null = null
    ) {}
}

export class ShipmentEvent {
    public constructor(
        public id: number = 0,
        public shipmentId: number = 0,
        public idempotencyKey: string = "",
        public status: ShipmentStatus = ShipmentStatus.LABEL_CREATED,
        public description: string | null = null,
        public location: string | null = null,
        public occurredAt: Date | null = null,
        public createdAt: Date | null = null
    ) {}
}

export type ShipmentWithEvents = {
    shipment: Shipment;
    events: ShipmentEvent[];
};
