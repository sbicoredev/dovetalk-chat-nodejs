import { describeDependencyOutage } from "../../support/dependency-outage";
import { guardStack } from "../../support/stack";

guardStack();

describeDependencyOutage("postgres");
