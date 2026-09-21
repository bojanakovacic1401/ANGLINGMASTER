import {
    Pool,
    RowDataPacket
} from "mysql2/promise";
import { ShipmentStatus } from "../../Domain/enums/Shipping";
import {
    Shipment,
    ShipmentEvent
} from "../../Domain/models/Shipment";
import { IShipmentRepository } from "../../Domain/repositories/IShipmentRepository";

type ShipmentRow = RowDataPacket & {
    shipment_id: number;
    order_id: number;
    provider: string;
    provider_shipment_id: string | null;
    carrier: string;
    tracking_number: string;
    tracking_url: string | null;
    cash_on_delivery_amount: string;
    currency: string;
    status: ShipmentStatus;
    is_current: number | boolean;
    last_event_at: Date | null;
    shipped_at: Date | null;
    delivered_at: Date | null;
    cancelled_at: Date | null;
    created_at: Date;
    updated_at: Date;
};

type ShipmentEventRow = RowDataPacket & {
    shipment_event_id: number;
    shipment_id: number;
    idempotency_key: string;
    status: ShipmentStatus;
    description: string | null;
    location: string | null;
    occurred_at: Date;
    created_at: Date;
};

export class ShipmentRepository implements IShipmentRepository {
    public constructor(private db: Pool) {}

    public async findById(id: number): Promise<Shipment | null> {
        const [rows] = await this.db.query<ShipmentRow[]>(
            `${this.baseSelect()}
             WHERE shipment_id = ?
             LIMIT 1`,
            [id]
        );

        return rows.length === 0
            ? null
            : this.mapShipment(rows[0]);
    }

    public async findByOrderId(orderId: number): Promise<Shipment[]> {
        const [rows] = await this.db.query<ShipmentRow[]>(
            `${this.baseSelect()}
             WHERE order_id = ?
             ORDER BY shipment_id DESC`,
            [orderId]
        );

        return rows.map((row) => this.mapShipment(row));
    }

    public async findEventsByShipmentId(
        shipmentId: number
    ): Promise<ShipmentEvent[]> {
        const [rows] = await this.db.query<ShipmentEventRow[]>(
            `
            SELECT
                shipment_event_id,
                shipment_id,
                idempotency_key,
                status,
                description,
                location,
                occurred_at,
                created_at
            FROM shipment_events
            WHERE shipment_id = ?
            ORDER BY occurred_at ASC, shipment_event_id ASC
            `,
            [shipmentId]
        );

        return rows.map(
            (row) => new ShipmentEvent(
                row.shipment_event_id,
                row.shipment_id,
                row.idempotency_key,
                row.status,
                row.description,
                row.location,
                row.occurred_at,
                row.created_at
            )
        );
    }

    private baseSelect(): string {
        return `
            SELECT
                shipment_id,
                order_id,
                provider,
                provider_shipment_id,
                carrier,
                tracking_number,
                tracking_url,
                cash_on_delivery_amount,
                currency,
                status,
                is_current,
                last_event_at,
                shipped_at,
                delivered_at,
                cancelled_at,
                created_at,
                updated_at
            FROM shipments
        `;
    }

    private mapShipment(row: ShipmentRow): Shipment {
        return new Shipment(
            row.shipment_id,
            row.order_id,
            row.provider,
            row.provider_shipment_id,
            row.carrier,
            row.tracking_number,
            row.tracking_url,
            row.cash_on_delivery_amount,
            row.currency,
            row.status,
            Boolean(row.is_current),
            row.last_event_at,
            row.shipped_at,
            row.delivered_at,
            row.cancelled_at,
            row.created_at,
            row.updated_at
        );
    }
}
