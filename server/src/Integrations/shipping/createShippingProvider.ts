import { env } from "../../config/env";
import { IShippingProvider } from "./IShippingProvider";
import { ManualShippingProvider } from "./ManualShippingProvider";

export function createShippingProvider(): IShippingProvider {
    if (env.SHIPPING_PROVIDER === "manual") {
        return new ManualShippingProvider();
    }

    throw new Error(
        `Unsupported shipping provider: ${env.SHIPPING_PROVIDER}`
    );
}
