'use strict';

const tables = require('./tables');
const joins = require('./joins');

describe('select tests', () => {

  describe('table tests', () => {

    describe('orders tests', () => {

      const t = tables.orders;

      it('should create a list of all fields', () => {
        expect(t.select()).toBe(
          '"s1"."orders"."company", "s1"."orders"."order_id", "s1"."orders"."order_date", "s1"."orders"."customer", "s1"."orders"."delivery_name", "s1"."orders"."delivery_address_company", ' +
          '"s1"."orders"."delivery_address_street", "s1"."orders"."delivery_address_locality", "s1"."orders"."delivery_address_city", "s1"."orders"."delivery_address_region", ' +
          '"s1"."orders"."delivery_address_postalCode", "s1"."orders"."delivery_address_country", "s1"."orders"."billing_name" as "invoice_name", ' +
          '"s1"."orders"."billing_address_company" as "invoice_address_company", "s1"."orders"."billing_address_street" as "invoice_address_street", ' +
          '"s1"."orders"."billing_address_locality" as "invoice_address_locality", "s1"."orders"."billing_address_city" as "invoice_address_city", ' +
          '"s1"."orders"."billing_address_region" as "invoice_address_region", "s1"."orders"."billing_address_postalCode" as "invoice_address_postalCode", ' +
          '"s1"."orders"."billing_address_country" as "invoice_address_country"'
        );
      });

      it('should create a list of delivery contact fields', () => {
        expect(t.select('delivery')).toBe(
          '"s1"."orders"."delivery_name", "s1"."orders"."delivery_address_company", "s1"."orders"."delivery_address_street", "s1"."orders"."delivery_address_locality", ' +
          '"s1"."orders"."delivery_address_city", "s1"."orders"."delivery_address_region", "s1"."orders"."delivery_address_postalCode", "s1"."orders"."delivery_address_country"'
        );
      });

      it('should create a list of invoice address fields', () => {
        expect(t.select({ invoice: 'address' })).toBe(
          '"s1"."orders"."billing_address_company" as "invoice_address_company", "s1"."orders"."billing_address_street" as "invoice_address_street", ' +
          '"s1"."orders"."billing_address_locality" as "invoice_address_locality", "s1"."orders"."billing_address_city" as "invoice_address_city", ' +
          '"s1"."orders"."billing_address_region" as "invoice_address_region", "s1"."orders"."billing_address_postalCode" as "invoice_address_postalCode", ' +
          '"s1"."orders"."billing_address_country" as "invoice_address_country"'
        );
      });

      it('should create a list of fields with the addressLine selector', () => {
        expect(t.select('.addressLine')).toBe(
          '"s1"."orders"."delivery_name", "s1"."orders"."delivery_address_company", "s1"."orders"."delivery_address_street", "s1"."orders"."delivery_address_locality", ' +
          '"s1"."orders"."delivery_address_city", "s1"."orders"."delivery_address_region", "s1"."orders"."billing_name" as "invoice_name", ' +
          '"s1"."orders"."billing_address_company" as "invoice_address_company", "s1"."orders"."billing_address_street" as "invoice_address_street", ' +
          '"s1"."orders"."billing_address_locality" as "invoice_address_locality", "s1"."orders"."billing_address_city" as "invoice_address_city", ' +
          '"s1"."orders"."billing_address_region" as "invoice_address_region"'
        );
      });

      it('should create a list of fields from company and delivery address', () => {
        expect(t.select(['company', { delivery: 'address' }])).toBe(
          '"s1"."orders"."company", "s1"."orders"."delivery_address_company", "s1"."orders"."delivery_address_street", "s1"."orders"."delivery_address_locality", ' +
          '"s1"."orders"."delivery_address_city", "s1"."orders"."delivery_address_region", "s1"."orders"."delivery_address_postalCode", "s1"."orders"."delivery_address_country"'
        );
      });

      it('should create a list of fields from company and some of delivery address via object selector (1)', () => {
        expect(t.select(['company', { delivery: { address: '!street,locality' } }])).toBe(
          '"s1"."orders"."company", "s1"."orders"."delivery_address_company", "s1"."orders"."delivery_address_city", "s1"."orders"."delivery_address_region", ' +
            '"s1"."orders"."delivery_address_postalCode", "s1"."orders"."delivery_address_country"'
        );
      });

      it('should create a list of fields from company and some of delivery address via object selector (2)', () => {
        expect(t.select(['company', { delivery: { address: '!street, locality' } }])).toBe(
          '"s1"."orders"."company", "s1"."orders"."delivery_address_company", "s1"."orders"."delivery_address_city", "s1"."orders"."delivery_address_region", ' +
            '"s1"."orders"."delivery_address_postalCode", "s1"."orders"."delivery_address_country"'
        );
      });

      it('should create a list of fields from company and delivery name', () => {
        expect(t.select(['company', { delivery: '!address' }])).toBe(
          '"s1"."orders"."company", "s1"."orders"."delivery_name"'
        );
      });

      it('should create a list of fields like company and delivery name', () => {
        expect(t.select([/company/, { delivery: '!address' }])).toBe(
          '"s1"."orders"."company", "s1"."orders"."delivery_name", "s1"."orders"."delivery_address_company", "s1"."orders"."billing_address_company" as "invoice_address_company"'
        );
      });

    });

    describe('order line tests', () => {

      const t = tables.order_lines;

      it('should create a list of all fields', () => {
        expect(t.select()).toBe(
          '"ol1"."company", "ol1"."order_id", "ol1"."line_no", "ol1"."sku", "ol1"."description", "ol1"."qty", "ol1"."price"'
        );
      });

      it('should create a list of primary key fields', () => {
        expect(t.select(col => col.primaryKey)).toBe('"ol1"."company", "ol1"."order_id", "ol1"."line_no"');
      });

    });

    describe('stock table tests', () => {

      const t = tables.stock;

      it('should create a list of all fields', () => {
        expect(t.select()).toBe('"stock"."company", "stock"."sku", "stock"."description"');
      });

    });

    describe('inventory tests', () => {
      
      const t = tables.inventory;

      it("should select fields with tag 'number'", () => {
        expect(t.select('.number')).toBe('"inventory"."qty", "inventory"."cost"');
      });

      it("should select fields without tag 'number'", () => {
        expect(t.select('!.number')).toBe('"inventory"."company", "inventory"."sku", "inventory"."warehouse_name", "inventory"."bin", "inventory"."time"');
      });

    });

  });

  describe('join tests', () => {

    describe('orders tests', () => {

      const j = joins.orders;

      it('should create a list of all fields', () => {
        expect(j.select()).toBe(
          '"s1"."orders"."company", "s1"."orders"."order_id", "s1"."orders"."order_date", "s1"."orders"."customer", "s1"."orders"."delivery_name", ' +
          '"s1"."orders"."delivery_address_company", "s1"."orders"."delivery_address_street", "s1"."orders"."delivery_address_locality", ' +
          '"s1"."orders"."delivery_address_city", "s1"."orders"."delivery_address_region", "s1"."orders"."delivery_address_postalCode", ' +
          '"s1"."orders"."delivery_address_country", "s1"."orders"."billing_name" as "invoice_name", "s1"."orders"."billing_address_company" as "invoice_address_company", ' +
          '"s1"."orders"."billing_address_street" as "invoice_address_street", "s1"."orders"."billing_address_locality" as "invoice_address_locality", ' +
          '"s1"."orders"."billing_address_city" as "invoice_address_city", "s1"."orders"."billing_address_region" as "invoice_address_region", ' +
          '"s1"."orders"."billing_address_postalCode" as "invoice_address_postalCode", "s1"."orders"."billing_address_country" as "invoice_address_country", ' +
          '"ol1"."company" as "lines_company", "ol1"."order_id" as "lines_order_id", "ol1"."line_no" as "lines_line_no", "ol1"."sku" as "lines_sku", ' +
          '"ol1"."description" as "lines_description", "ol1"."qty" as "lines_qty", "ol1"."price" as "lines_price"'
        );
      });

      it('should create a list of order_lines fields', () => {
        expect(j.select('@order_lines')).toBe(
          '"ol1"."company" as "lines_company", "ol1"."order_id" as "lines_order_id", "ol1"."line_no" as "lines_line_no", ' +
          '"ol1"."sku" as "lines_sku", "ol1"."description" as "lines_description", "ol1"."qty" as "lines_qty", "ol1"."price" as "lines_price"'
        );
      });

      it('should create a list of fields not in order_lines', () => {
        expect(j.select('!@order_lines')).toBe(
          '"s1"."orders"."company", "s1"."orders"."order_id", "s1"."orders"."order_date", "s1"."orders"."customer", "s1"."orders"."delivery_name", ' +
            '"s1"."orders"."delivery_address_company", "s1"."orders"."delivery_address_street", "s1"."orders"."delivery_address_locality", ' +
            '"s1"."orders"."delivery_address_city", "s1"."orders"."delivery_address_region", "s1"."orders"."delivery_address_postalCode", ' +
            '"s1"."orders"."delivery_address_country", "s1"."orders"."billing_name" as "invoice_name", "s1"."orders"."billing_address_company" as "invoice_address_company", ' +
            '"s1"."orders"."billing_address_street" as "invoice_address_street", "s1"."orders"."billing_address_locality" as "invoice_address_locality", ' +
            '"s1"."orders"."billing_address_city" as "invoice_address_city", "s1"."orders"."billing_address_region" as "invoice_address_region", ' +
            '"s1"."orders"."billing_address_postalCode" as "invoice_address_postalCode", "s1"."orders"."billing_address_country" as "invoice_address_country"');
      });

      it('should create a list of address fields and order_line fields', () => {
       expect(j.select(['.address', '@order_lines'])).toBe(
         '"s1"."orders"."delivery_address_company", "s1"."orders"."delivery_address_street", "s1"."orders"."delivery_address_locality", ' +
           '"s1"."orders"."delivery_address_city", "s1"."orders"."delivery_address_region", "s1"."orders"."delivery_address_postalCode", ' +
           '"s1"."orders"."delivery_address_country", "s1"."orders"."billing_address_company" as "invoice_address_company", ' +
           '"s1"."orders"."billing_address_street" as "invoice_address_street", "s1"."orders"."billing_address_locality" as "invoice_address_locality", ' +
           '"s1"."orders"."billing_address_city" as "invoice_address_city", "s1"."orders"."billing_address_region" as "invoice_address_region", ' +
           '"s1"."orders"."billing_address_postalCode" as "invoice_address_postalCode", "s1"."orders"."billing_address_country" as "invoice_address_country", ' +
           '"ol1"."company" as "lines_company", "ol1"."order_id" as "lines_order_id", "ol1"."line_no" as "lines_line_no", "ol1"."sku" as "lines_sku", ' +
           '"ol1"."description" as "lines_description", "ol1"."qty" as "lines_qty", "ol1"."price" as "lines_price"'
        );
      });

    });

    describe("inventory2 tests", () => {

      const j = joins.inventory2;

      it('Should produce a list of all fields', () => {
        expect(j.select()).toBe(
          '"stock"."company", "stock"."sku", "stock"."description", "w1"."company" as "warehouse_company", "w1"."name" as "warehouse_name", ' +
          '"w1"."description" as "warehouse_description", "w1"."address_company" as "warehouse_address_company", "w1"."address_street" as ' +
          '"warehouse_address_street", "w1"."address_locality" as "warehouse_address_locality", "w1"."address_city" as "warehouse_address_city", ' +
          '"w1"."address_region" as "warehouse_address_region", "w1"."address_postalCode" as "warehouse_address_postalCode", ' +
          '"w1"."address_country" as "warehouse_address_country", "warehouse_bins"."company" as "warehouse_bins_company", "warehouse_bins"."warehouse_name" as ' +
          '"warehouse_bins_warehouse_name", "warehouse_bins"."bin" as "warehouse_bins_bin", "inventory"."company" as "warehouse_bins_inventory_company", ' +
          '"inventory"."sku" as "warehouse_bins_inventory_sku", "inventory"."warehouse_name" as "warehouse_bins_inventory_warehouse_name", "inventory"."bin" as "warehouse_bins_inventory_bin", ' +
          '"inventory"."time" as "warehouse_bins_inventory_time", "inventory"."qty" as "warehouse_bins_inventory_qty", "inventory"."cost" as "warehouse_bins_inventory_cost"'
        );
      });

      it('should select fields using object selector', () => {
        expect(j.select({ company: true, warehouse: ['description', { bins: 'inventory' } ] })).toBe(
          '"stock"."company", "w1"."description" as "warehouse_description", "inventory"."company" as "warehouse_bins_inventory_company", ' +
            '"inventory"."sku" as "warehouse_bins_inventory_sku", "inventory"."warehouse_name" as "warehouse_bins_inventory_warehouse_name", ' +
            '"inventory"."bin" as "warehouse_bins_inventory_bin", "inventory"."time" as "warehouse_bins_inventory_time", ' +
            '"inventory"."qty" as "warehouse_bins_inventory_qty", "inventory"."cost" as "warehouse_bins_inventory_cost"'
        );
      });

    });

    describe('inventory3 tests', () => {

      const j = joins.inventory3;

      it('should select fields from stock and warehouse subtables, except warehouse address locality and city fields', () => {
        expect(j.select({ stock: true, bins: { warehouse: ['!address', { address: '!locality, city' } ] } })).toBe(
          '"w1"."company" as "bins_warehouse_company", "w1"."name" as "bins_warehouse_name", "w1"."description" as "bins_warehouse_description", ' +
            '"w1"."address_company" as "bins_warehouse_address_company", "w1"."address_street" as "bins_warehouse_address_street", ' +
            '"w1"."address_region" as "bins_warehouse_address_region", "w1"."address_postalCode" as "bins_warehouse_address_postalCode", ' +
            '"w1"."address_country" as "bins_warehouse_address_country", "sk1"."company" as "stock_company", "sk1"."sku" as "stock_sku", ' +
            '"sk1"."description" as "stock_description"'
        );
      });

      it('should select from inventory and warehouse tables', () => {
        expect(j.select(['@w1', '@inventory'])).toBe(
          '"inventory"."company", "inventory"."sku", "inventory"."warehouse_name", "inventory"."bin", "inventory"."time", "inventory"."qty", "inventory"."cost", ' +
            '"w1"."company" as "bins_warehouse_company", "w1"."name" as "bins_warehouse_name", "w1"."description" as "bins_warehouse_description", ' +
            '"w1"."address_company" as "bins_warehouse_address_company", "w1"."address_street" as "bins_warehouse_address_street", ' +
            '"w1"."address_locality" as "bins_warehouse_address_locality", "w1"."address_city" as "bins_warehouse_address_city", ' +
            '"w1"."address_region" as "bins_warehouse_address_region", "w1"."address_postalCode" as "bins_warehouse_address_postalCode", ' +
            '"w1"."address_country" as "bins_warehouse_address_country"'
        );
      });

      it('should select from inventory and warehouse tables, using table name for warehouse', () => {
        expect(j.select(['@warehouse', '@inventory'])).toBe(
          '"inventory"."company", "inventory"."sku", "inventory"."warehouse_name", "inventory"."bin", "inventory"."time", "inventory"."qty", "inventory"."cost", ' +
            '"w1"."company" as "bins_warehouse_company", "w1"."name" as "bins_warehouse_name", "w1"."description" as "bins_warehouse_description", ' +
            '"w1"."address_company" as "bins_warehouse_address_company", "w1"."address_street" as "bins_warehouse_address_street", ' +
            '"w1"."address_locality" as "bins_warehouse_address_locality", "w1"."address_city" as "bins_warehouse_address_city", ' +
            '"w1"."address_region" as "bins_warehouse_address_region", "w1"."address_postalCode" as "bins_warehouse_address_postalCode", ' +
            '"w1"."address_country" as "bins_warehouse_address_country"'
        );
      });

    });

  });

  describe("Options tests", () => {

    const t = tables.orders;

    it('Should order query by company', () => {
      expect(t.selectWhere('company', {}, { orderBy: 'company' })).toBe(
        `"s1"."orders"."company" from "s1"."orders" where 1 = 1 order by "s1"."orders"."company" asc`
      );
    });

    it('Should order query by company ascending and customer descending', () => {
      expect(t.selectWhere('company', {}, { orderBy: ['company', 'customer desc'] })).toBe(
        `"s1"."orders"."company" from "s1"."orders" where 1 = 1 order by "s1"."orders"."company" asc, "s1"."orders"."customer" desc`
      );
    });

    it('Should order query by company ascending and group by customer', () => {
      expect(t.selectWhere('company', {}, { orderBy: 'company', groupBy: 'customer' })).toBe(
        `"s1"."orders"."company" from "s1"."orders" where 1 = 1 group by "s1"."orders"."customer" order by "s1"."orders"."company" asc`
      );
    });

    it('Should order query by company ascending and group by customer with having clause', () => {
      expect(t.selectWhere('company', {}, { orderBy: 'company', groupBy: 'customer', having: { customer: 'ACME01' } })).toBe(
        `"s1"."orders"."company" from "s1"."orders" where 1 = 1 group by "s1"."orders"."customer" having "s1"."orders"."customer" = 'ACME01' order by "s1"."orders"."company" asc`
      );
    });

    it('Should limit query to first 10 records', () => {
      expect(t.selectWhere('company', {}, { limit: 10 })).toBe(
        `"s1"."orders"."company" from "s1"."orders" where 1 = 1 limit 10`
      );
    });

    it('Should limit query to 10 records starting at 100', () => {
      expect(t.selectWhere('company', {}, { start: 100, limit: 10 })).toBe(
        `"s1"."orders"."company" from "s1"."orders" where 1 = 1 limit 100, 10`
      );
    });
  });

  describe("qualifier tests", () => {

    const t = tables.orders;

    it("Should add distinct clause to query", () => {
      expect(t.SelectWhere('customer', { company: 'ACME01' }, { qualifier: 'distinct' })).toBe(
       `select distinct "s1"."orders"."customer" from "s1"."orders" where "s1"."orders"."company" = 'ACME01'`
      );
    });

    it("Should add distinct clause to query using only key fields", () => {
      expect(t.SelectWhereKey('customer', { company: 'ACME01' }, { qualifier: 'distinct' })).toBe(
       `select distinct "s1"."orders"."customer" from "s1"."orders" where "s1"."orders"."company" = 'ACME01'`
      );
    });

    it("Should add distinct clause to query using only main key fields", () => {
      expect(t.SelectWhereMainKey('customer', { company: 'ACME01' }, { qualifier: 'distinct' })).toBe(
       `select distinct "s1"."orders"."customer" from "s1"."orders" where "s1"."orders"."company" = 'ACME01'`
      );
    });

    it("Should add distinct and high_priority clauses to query", () => {
      expect(t.SelectWhere('customer', { company: 'ACME01' }, { qualifier: ['distinct', 'high_priority'] })).toBe(
       `select distinct high_priority "s1"."orders"."customer" from "s1"."orders" where "s1"."orders"."company" = 'ACME01'`
      );
    });
  });

});
