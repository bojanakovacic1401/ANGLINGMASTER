export type ShippingRecipient = {
    name: string;
    phone: string;
    addressLine: string;
    city: string;
    postalCode: string;
    countryCode: string;
};

export type CreateProviderShipmentInput = {
    idempotencyKey: string;
    orderId: number;
    orderNumber: string;
    recipient: ShippingRecipient;
    carrier: string;
    trackingNumber: string | null;
    trackingUrl: string | null;
    cashOnDeliveryAmount: string;
    currency: "RSD";
};

export type CreatedProviderShipment = {
    providerShipmentId: string | null;
    carrier: string;
    trackingNumber: string;
    trackingUrl: string | null;
};

export interface IShippingProvider {
    readonly name: string;
    createShipment(
        input: CreateProviderShipmentInput
    ): Promise<CreatedProviderShipment>;
}
