import { afterAll, describe, expect, it } from 'vitest';
import { closeDb } from '@/db/client';
import { listAdminCategories } from '@/lib/services/adminCatalog';
import { getAdminCustomer, listAdminCustomers } from '@/lib/services/adminCustomers';
import { listAdminOrders } from '@/lib/services/adminOrders';
import { createOrder } from '@/lib/services/orders';
import { checkout, makeAdmin, makeProduct } from './helpers';

afterAll(closeDb);

/**
 * Regression: correlated subqueries referenced the outer table's id unqualified, which Postgres bound
 * to the inner table — so order/product counts were always 0 and "last order" always null.
 */
describe('admin list aggregates', () => {
  it('counts orders, items and products per row', async () => {
    const admin = await makeAdmin();
    const { variant, category } = await makeProduct(admin, { stock: 10 });
    const input = checkout(variant.id, 3);
    const placed = await createOrder(input);

    const { rows: customers } = await listAdminCustomers({ q: input.customer.email });
    expect(customers).toHaveLength(1);
    expect(customers[0]!.ordersCount).toBe(1);
    expect(customers[0]!.lastOrderAt).toBeInstanceOf(Date);

    const detail = await getAdminCustomer(customers[0]!.id);
    expect(detail?.customer.ordersCount).toBe(1);

    const { rows: orders } = await listAdminOrders({ q: placed.order.orderNumber });
    expect(orders.find((o) => o.id === placed.order.id)?.itemCount).toBe(3);

    const cats = await listAdminCategories();
    expect(cats.find((c) => c.id === category.id)?.productCount).toBe(1);
  });
});
