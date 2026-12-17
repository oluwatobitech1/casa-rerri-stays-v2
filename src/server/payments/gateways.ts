import type { PaymentGatewayId } from "@/lib/types";
import { flutterwave } from "./flutterwave";
import { paystack } from "./paystack";
import type { PaymentGateway } from "./types";

export const GATEWAYS: Record<PaymentGatewayId, PaymentGateway> = { paystack, flutterwave };
export const gateway = (id: PaymentGatewayId) => GATEWAYS[id];
