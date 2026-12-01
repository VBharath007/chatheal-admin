"use client";

import Portal from "@/components/Portal";
import AssessmentRequestsScreen from "@/components/screens/AssessmentRequestsScreen";

export default function AssessmentsPage() {
  return (
    <Portal admin>
      <AssessmentRequestsScreen />
    </Portal>
  );
}
