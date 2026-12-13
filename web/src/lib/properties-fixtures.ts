import type { PropertyRecord } from "@/lib/properties-model";

/** Synthetic demo properties (invented names, addresses and amounts). */
export function demoProperties(today: string): PropertyRecord[] {
  const year = Number(today.slice(0, 4));
  return [
    {
      id: "demo-prop-1", name: "Demo διαμέρισμα Α", address: "Οδός Δοκιμής 1, Demo Πόλη", type: "Διαμέρισμα", owner: "Demo Σύζυγος",
      status: "Μισθωμένο", tenant: "Demo Μισθωτής Α", monthlyRent: 380, leaseStart: `${year - 1}-03-01`, leaseEnd: `${year + 1}-02-28`,
      deposit: 380, documentUrl: "https://example.com/demo-lease-a.pdf", inOwnerBudget: false, note: "Συνθετικό σημείωμα: το μίσθωμα δεν μπαίνει στο budget.",
    },
    {
      id: "demo-prop-2", name: "Demo διαμέρισμα Β", address: "Οδός Δοκιμής 2, Demo Πόλη", type: "Διαμέρισμα", owner: "Demo Σύζυγος",
      status: "Μισθωμένο", tenant: "Demo Μισθωτής Β", monthlyRent: 320, leaseStart: `${year - 1}-09-01`, leaseEnd: `${year}-12-31`,
      deposit: null, documentUrl: null, inOwnerBudget: false, note: null,
    },
    {
      id: "demo-prop-3", name: "Demo κατάστημα", address: "Οδός Παραδείγματος 23, Demo Πόλη", type: "Κατάστημα", owner: "Demo Ιδιοκτήτης",
      status: null, tenant: null, monthlyRent: null, leaseStart: null, leaseEnd: null, deposit: null, documentUrl: null, inOwnerBudget: null, note: null,
    },
  ];
}
