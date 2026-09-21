import {
    Shipment,
    ShipmentEvent
} from "../models/Shipment";

export interface IShipmentRepository {
    findById(id: number): Promise<Shipment | null>;
    findByOrderId(orderId: number): Promise<Shipment[]>;
    findEventsByShipmentId(shipmentId: number): Promise<ShipmentEvent[]>;
}
