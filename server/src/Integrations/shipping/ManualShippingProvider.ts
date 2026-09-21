import {
    CreatedProviderShipment,
    CreateProviderShipmentInput,
    IShippingProvider
} from "./IShippingProvider";

/**
 * Legitimate production mode for merchants that create courier labels in the
 * courier's own portal and then enter the tracking details in AnglingMaster.
 * No fake courier API is simulated here.
 */
export class ManualShippingProvider implements IShippingProvider {
    public readonly name = "manual";

    public async createShipment(
        input: CreateProviderShipmentInput
    ): Promise<CreatedProviderShipment> {
        const trackingNumber = input.trackingNumber?.trim();

        if (!trackingNumber) {
            throw new Error(
                "Tracking number is required when SHIPPING_PROVIDER=manual."
            );
        }

        return {
            providerShipmentId: null,
            carrier: input.carrier.trim(),
            trackingNumber,
            trackingUrl: input.trackingUrl?.trim() || null
        };
    }
}
