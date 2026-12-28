import "server-only";
import { getOperatorEnv } from "@/lib/env/server";
import { operatorDetails } from "./operator";

export const getOperator = () =>
  operatorDetails(getOperatorEnv().OPERATOR_EMAIL, process.env.NODE_ENV === "production");
