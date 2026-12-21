import { getTableName, sql, type Column } from 'drizzle-orm';

/**
 * Always-qualified column reference ("table"."column") for use inside correlated subqueries.
 *
 * Drizzle renders `${table.column}` unqualified when the outer query selects from a single table,
 * so in `(select count(*) from orders o where o.customer_id = ${customers.id})` the bare "id" would
 * bind to `o.id` instead of the outer customer — silently returning 0/null.
 */
export const col = (c: Column) => sql`${sql.identifier(getTableName(c.table))}.${sql.identifier(c.name)}`;
