export function scopeByOrg<T extends { orgId: string }>(records: T[], orgId: string): T[] {
  return records.filter((record) => record.orgId === orgId);
}

export function assertOrgMatch(record: { orgId: string }, orgId: string): void {
  if (record.orgId !== orgId) {
    throw new Error("Record does not belong to this organization");
  }
}

