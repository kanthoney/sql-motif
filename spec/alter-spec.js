'use strict';

const { Table } = require('../index');
const types = require('./types');
const tables = require('./tables');

describe('alter tests', () => {

  describe('order tests', () => {

    const table = tables.orders;

    it('should rename column from created_date to order_date (1)', () => {
      expect(table.RenameColumn('created_date', 'order_date')).toBe(
        'alter table "s1"."orders" rename column "created_date" to "order_date"'
      );
    });

    it('should create primary key', () => {
      expect(table.AddPrimaryKey()).toBe(
        'alter table "s1"."orders" add primary key("company", "order_id")'
      );
    });

    it('should change column delivery_name', () => {
      expect(table.ChangeColumn('delivery_name')).toBe(
        'alter table "s1"."orders" alter "delivery_name" varchar(35) not null default \'\''
      );
    });

    it('should drop column delivery_name', () => {
      expect(table.DropColumn('delivery_name')).toBe(
        'alter table "s1"."orders" drop column "delivery_name"'
      );
    });

    it('should drop column delivery_name if it exists', () => {
      expect(table.DropColumnIfExists('delivery_name')).toBe(
        'alter table "s1"."orders" drop column if exists "delivery_name"'
      );
    });

    it('should drop all delivery columns', () => {
      expect(table.DropColumn('delivery')).toBe(
        'alter table "s1"."orders" drop column "delivery_name", drop column "delivery_address_company", drop column "delivery_address_street", ' +
          'drop column "delivery_address_locality", drop column "delivery_address_city", drop column "delivery_address_region", ' +
          'drop column "delivery_address_postalCode", drop column "delivery_address_country"'
      );
    });

    it('should drop all delivery columns that exist', () => {
      expect(table.DropColumnIfExists('delivery')).toBe(
        'alter table "s1"."orders" drop column if exists "delivery_name", ' +
          'drop column if exists "delivery_address_company", ' +
          'drop column if exists "delivery_address_street", ' +
          'drop column if exists "delivery_address_locality", ' +
          'drop column if exists "delivery_address_city", ' +
          'drop column if exists "delivery_address_region", ' +
          'drop column if exists "delivery_address_postalCode", ' +
          'drop column if exists "delivery_address_country"'
      );
    });

    it('should add column invoice_name', () => {
      expect(table.AddColumn('invoice_name')).toBe(
        'alter table "s1"."orders" add column "billing_name" varchar(35) not null default \'\''
      );
    });

    it("should add column invoice_name if it doesn't exist", () => {
      expect(table.AddColumnIfNotExists('invoice_name')).toBe(
        'alter table "s1"."orders" add column if not exists "billing_name" varchar(35) not null default \'\''
      );
    });

    it("should add composite column invoice if columns don't exist", () => {
      expect(table.AddColumnIfNotExists('invoice')).toBe(
        'alter table "s1"."orders" add column if not exists "billing_name" varchar(35) not null default \'\', ' +
          'add column if not exists "billing_address_company" varchar(35) not null default \'\', ' +
          'add column if not exists "billing_address_street" varchar(35) not null default \'\', ' +
          'add column if not exists "billing_address_locality" varchar(35) not null default \'\', ' +
          'add column if not exists "billing_address_city" varchar(35) not null default \'\', ' +
          'add column if not exists "billing_address_region" varchar(35) not null default \'\', ' +
          'add column if not exists "billing_address_postalCode" varchar(15) not null default \'\', ' +
          'add column if not exists "billing_address_country" varchar(2) not null default \'GB\''
      );
    });

    it('should rename table from sales_orders', () => {
      expect(table.Rename('sales_orders')).toBe('alter table "s1"."sales_orders" rename to "orders"');
    });

    it('should rename table from sales_orders in the s2 schema', () => {
      expect(table.Rename('sales_orders', { schema: 's2' })).toBe('alter table "s2"."sales_orders" rename to "orders"');
    });

    it('should add an index (1)', () => {
      expect(table.AddIndex({ columns: ['company', 'delivery_name'], name: 'delivery_name_idx' })).toBe(
        'alter table "s1"."orders" add index "delivery_name_idx"("company", "delivery_name")'
      );
    });
    
    it('should drop an index (1)', () => {
      expect(table.DropIndex('company_idx')).toBe(
        'alter table "s1"."orders" drop index "company_idx"'
      );
    });

    it('should drop an index if it exists', () => {
      expect(table.DropIndexIfExists('company_idx')).toBe(
        'alter table "s1"."orders" drop index if exists "company_idx"'
      );
    });

    it('should add a foreign key (1)', () => {
      expect(table.AddReference({ table: 'customers', columns: ['company', 'customer:account'], name: 'customer_ref', onDelete: 'cascade', onUpdate: 'restrict' })).toBe(
        'alter table "s1"."orders" ' +
          'add foreign key "customer_ref" ("company", "customer") references "customers" ("company", "account") on update restrict on delete cascade'
      );
    });

    it('should drop a foreign key (1)', () => {
      expect(table.DropReference('customer_ref')).toBe(
        'alter table "s1"."orders" drop foreign key "customer_ref"'
      );
    });

    it('should drop a foreign key if it exists', () => {
      expect(table.DropReferenceIfExists('customer_ref')).toBe(
        'alter table "s1"."orders" drop foreign key if exists "customer_ref"'
      );
    });

    it('should change all columns in delivery', () => {
      expect(table.ChangeColumn('delivery')).toBe(
        `alter table "s1"."orders" ` +
          `alter "delivery_name" varchar(35) not null default '', ` +
          `alter "delivery_address_company" varchar(35) not null default '', ` +
          `alter "delivery_address_street" varchar(35) not null default '', ` +
          `alter "delivery_address_locality" varchar(35) not null default '', ` +
          `alter "delivery_address_city" varchar(35) not null default '', ` +
          `alter "delivery_address_region" varchar(35) not null default '', ` +
          `alter "delivery_address_postalCode" varchar(15) not null default '', ` +
          `alter "delivery_address_country" varchar(2) not null default 'GB'`
      );
    });

    it('should change all columns in delivery using multiple statements', () => {
      expect(table.ChangeColumn('delivery', { multipleStatements: true })).toEqual([
        `alter table "s1"."orders" alter "delivery_name" varchar(35) not null default ''`,
        `alter table "s1"."orders" alter "delivery_address_company" varchar(35) not null default ''`,
        `alter table "s1"."orders" alter "delivery_address_street" varchar(35) not null default ''`,
        `alter table "s1"."orders" alter "delivery_address_locality" varchar(35) not null default ''`,
        `alter table "s1"."orders" alter "delivery_address_city" varchar(35) not null default ''`,
        `alter table "s1"."orders" alter "delivery_address_region" varchar(35) not null default ''`,
        `alter table "s1"."orders" alter "delivery_address_postalCode" varchar(15) not null default ''`,
        `alter table "s1"."orders" alter "delivery_address_country" varchar(2) not null default 'GB'`
      ]);
    });

    it('should rename all columns in delivery', () => {
      expect(table.ChangeColumn('delivery', { oldName: 'dispatch' })).toBe(
        `alter table "s1"."orders" ` +
          `rename column "dispatch_name" to "delivery_name", ` +
          `alter "delivery_name" varchar(35) not null default '', ` +
          `rename column "dispatch_address_company" to "delivery_address_company", ` +
          `alter "delivery_address_company" varchar(35) not null default '', ` +
          `rename column "dispatch_address_street" to "delivery_address_street", ` +
          `alter "delivery_address_street" varchar(35) not null default '', ` +
          `rename column "dispatch_address_locality" to "delivery_address_locality", ` +
          `alter "delivery_address_locality" varchar(35) not null default '', ` +
          `rename column "dispatch_address_city" to "delivery_address_city", ` +
          `alter "delivery_address_city" varchar(35) not null default '', ` +
          `rename column "dispatch_address_region" to "delivery_address_region", ` +
          `alter "delivery_address_region" varchar(35) not null default '', ` +
          `rename column "dispatch_address_postalCode" to "delivery_address_postalCode", ` +
          `alter "delivery_address_postalCode" varchar(15) not null default '', ` +
          `rename column "dispatch_address_country" to "delivery_address_country", ` +
          `alter "delivery_address_country" varchar(2) not null default 'GB'`
      );
    });

  });

  describe('dialects tests', () => {

    describe('mysql tests', () => {

      const table = new Table({
        dialect: 'mysql',
        types,
        schema: 's1',
        name: 'orders',
        columns: [
          { name: 'company', type: 'account', primaryKey: true, notNull: true },
          { name: 'order_id', type: 'primaryId' },
          { name: 'order_date', type: 'date' },
          { name: 'customer', type: 'account' },
          { name: 'delivery', type: 'contact' },
          { name: 'billing', type: 'contact', alias: 'invoice' }
        ]
      });

      it('should rename column from created_date to order_date (2)', () => {
        expect(table.RenameColumn('created_date', 'order_date')).toBe(
          'alter table `s1`.`orders` change column `created_date` `order_date` date'
        );
      });
      
      it('should add primary key', () => {
        expect(table.AddPrimaryKey()).toBe(
          'alter table `s1`.`orders` add primary key(`company`, `order_id`)'
        );
      });
      
      it('should change column delivery_name', () => {
        expect(table.ChangeColumn('delivery_name')).toBe(
          'alter table `s1`.`orders` modify column `delivery_name` varchar(35) not null default \'\''
        );
      });
      
      it('should drop column delivery_name', () => {
        expect(table.DropColumn('delivery_name')).toBe(
          'alter table `s1`.`orders` drop column `delivery_name`'
        );
      });
      
      it('should add column invoice_name', () => {
        expect(table.AddColumn('invoice_name')).toBe(
          'alter table `s1`.`orders` add column `billing_name` varchar(35) not null default \'\''
        );
      });
      
      it('should rename table from sales_orders', () => {
        expect(table.Rename('sales_orders')).toBe('alter table `s1`.`sales_orders` rename to `s1`.`orders`');
      });
      
      it('should rename table from sales_orders in the s2 schema', () => {
        expect(table.Rename('sales_orders', { schema: 's2' })).toBe('alter table `s2`.`sales_orders` rename to `s1`.`orders`');
      });
      
      it('should add an index (2)', () => {
        expect(table.AddIndex({ columns: ['company', 'delivery_name'], name: 'delivery_name_idx' })).toBe(
          'alter table `s1`.`orders` add index `delivery_name_idx`(`company`, `delivery_name`)'
        );
      });

      it('should add an index (3)', () => {
        expect(table.AddIndex({ columns: ['company', 'delivery_name'], name: 'delivery_name_idx' }, { ignore: true })).toBe(
          'alter ignore table `s1`.`orders` add index `delivery_name_idx`(`company`, `delivery_name`)'
        );
      });
      
      it('should drop an index (2)', () => {
        expect(table.DropIndex('company_idx')).toBe(
          'alter table `s1`.`orders` drop index `company_idx`'
        );
      });

      it('should add a foreign key (2)', () => {
        expect(table.AddReference({ table: 'customers', columns: ['company', 'customer:account'], name: 'customer_ref', onDelete: 'cascade', onUpdate: 'restrict' })).toBe(
          'alter table `s1`.`orders` add foreign key `customer_ref` (`company`, `customer`) references `customers` (`company`, `account`) on update restrict on delete cascade'
        );
      });
      
      it('should drop a foreign key (2)', () => {
        expect(table.DropReference('customer_ref')).toBe(
          'alter table `s1`.`orders` drop foreign key `customer_ref`'
        );
      });

      it('should rename dispatch columns to delivery', () => {
        expect(table.ChangeColumn('delivery', { oldName: 'dispatch' })).toBe(
          "alter table `s1`.`orders` " +
            "change column `dispatch_name` `delivery_name` varchar(35) not null default '', " +
            "change column `dispatch_address_company` `delivery_address_company` varchar(35) not null default '', " +
            "change column `dispatch_address_street` `delivery_address_street` varchar(35) not null default '', " +
            "change column `dispatch_address_locality` `delivery_address_locality` varchar(35) not null default '', " +
            "change column `dispatch_address_city` `delivery_address_city` varchar(35) not null default '', " +
            "change column `dispatch_address_region` `delivery_address_region` varchar(35) not null default '', " +
            "change column `dispatch_address_postalCode` `delivery_address_postalCode` varchar(15) not null default '', " +
            "change column `dispatch_address_country` `delivery_address_country` varchar(2) not null default 'GB'"
        );
      });

      it('should change delivery_address_zip to delivery_address_postalCode', () => {
        expect(table.RenameColumn('delivery_address_zip', 'delivery_address_postalCode')).toBe(
          "alter table `s1`.`orders` change column `delivery_address_zip` `delivery_address_postalCode` varchar(15) not null default ''"
        );
      });

      describe('ignore tests', () => {

        it('should rename column from created_date to order_date (3)', () => {
          expect(table.RenameColumn('created_date', 'order_date', { ignore: true })).toBe(
            'alter ignore table `s1`.`orders` change column `created_date` `order_date` date'
          );
        });
        
        it('should change column delivery_name', () => {
          expect(table.ChangeColumn('delivery_name', { ignore: true })).toBe(
            'alter ignore table `s1`.`orders` modify column `delivery_name` varchar(35) not null default \'\''
          );
        });
        
        it('should drop column delivery_name', () => {
          expect(table.DropColumn('delivery_name', { ignore: true })).toBe(
            'alter ignore table `s1`.`orders` drop column `delivery_name`'
          );
        });
        
        it('should add column invoice_name', () => {
          expect(table.AddColumn('invoice_name', { ignore: true })).toBe(
            'alter ignore table `s1`.`orders` add column `billing_name` varchar(35) not null default \'\''
          );
        });
        
        it('should rename table from sales_orders', () => {
          expect(table.Rename('sales_orders', { ignore: true })).toBe('alter ignore table `s1`.`sales_orders` rename to `s1`.`orders`');
        });
        
        it('should rename table from sales_orders in the s2 schema', () => {
          expect(table.Rename('sales_orders', { schema: 's2', ignore: true })).toBe('alter ignore table `s2`.`sales_orders` rename to `s1`.`orders`');
        });
        
        it('should add an index (4)', () => {
          expect(table.AddIndex({ columns: ['company', 'delivery_name'], name: 'delivery_name_idx' }, { ignore: true })).toBe(
            'alter ignore table `s1`.`orders` add index `delivery_name_idx`(`company`, `delivery_name`)'
          );
        });
        
        it('should drop an index (3)', () => {
          expect(table.DropIndex('company_idx', { ignore: true })).toBe(
            'alter ignore table `s1`.`orders` drop index `company_idx`'
          );
        });

        it('should add a foreign key (3)', () => {
          expect(table.AddReference({
            table: 'customers',
            columns: ['company', 'customer:account'],
            name: 'customer_ref', onDelete: 'cascade', onUpdate: 'restrict'
          }, {
            ignore: true
          })).toBe(
            'alter ignore table `s1`.`orders` add foreign key `customer_ref` (`company`, `customer`) references `customers` (`company`, `account`) on update restrict on delete cascade'
          );
        });
        
        it('should drop a foreign key (3)', () => {
          expect(table.DropReference('customer_ref', { ignore: true })).toBe(
            'alter ignore table `s1`.`orders` drop foreign key `customer_ref`'
          );
        });

      });

    });
    
    describe('postgresql tests', () => {

      const table = new Table({
        dialect: 'postgres',
        types,
        schema: 's1',
        name: 'orders',
        columns: [
          { name: 'company', type: 'account', primaryKey: true, notNull: true },
          { name: 'order_id', type: 'primaryId' },
          { name: 'order_date', type: 'date' },
          { name: 'customer', type: 'account' },
          { name: 'delivery', type: 'contact' },
          { name: 'billing', type: 'contact', alias: 'invoice' }
        ]
      });

      it('should rename column from created_date to order_date (4)', () => {
        expect(table.RenameColumn('created_date', 'order_date')).toBe(
          'alter table "s1"."orders" rename column "created_date" to "order_date"'
        );
      });
      
      it('should rename column from created_date to order_date (5)', () => {
        expect(table.AddPrimaryKey()).toBe(
          'alter table "s1"."orders" add primary key("company", "order_id")'
        );
      });
      
      it('should change column delivery_name', () => {
        expect(table.ChangeColumn('delivery_name')).toBe(
          'alter table "s1"."orders" alter "delivery_name" varchar(35) not null default \'\''
        );
      });
      
      it('should drop column delivery_name', () => {
        expect(table.DropColumn('delivery_name')).toBe(
          'alter table "s1"."orders" drop column "delivery_name"'
        );
      });
      
      it('should add column invoice_name', () => {
        expect(table.AddColumn('invoice_name')).toBe(
          'alter table "s1"."orders" add column "billing_name" varchar(35) not null default \'\''
        );
      });
      
      it('should rename table from sales_orders', () => {
        expect(table.Rename('sales_orders')).toBe('alter table "s1"."sales_orders" rename to "orders"');
      });
      
      it('should rename table from sales_orders in the s2 schema', () => {
        expect(table.Rename('sales_orders', { schema: 's2' })).toEqual(
          ['alter table "s2"."sales_orders" set schema "s1"', 'alter table "s1"."sales_orders" rename to "orders"']
        );
      });
      
      it('should add an index (5)', () => {
        expect(table.AddIndex({ columns: ['company', 'delivery_name'], name: 'delivery_name_idx' })).toBe(
          'create index "delivery_name_idx" on "s1"."orders"("company", "delivery_name")'
        );
      });

      it('should drop an index (4)', () => {
        expect(table.DropIndex('company_idx')).toBe(
          'drop index "company_idx"'
        );
      });

      it('should add an index (6)', () => {
        expect(table.AddIndex({ columns: ['company', 'delivery_name'], name: 'delivery_name_idx' }, { ignore: true })).toBe(
          'create index if not exists "delivery_name_idx" on "s1"."orders"("company", "delivery_name")'
        );
      });

      it('should add a foreign key (4)', () => {
        expect(table.AddReference({ table: 'customers', columns: ['company', 'customer:account'], name: 'customer_ref', onDelete: 'cascade', onUpdate: 'restrict' })).toBe(
          'alter table "s1"."orders" add constraint "customer_ref" foreign key ("company", "customer") references "customers" ("company", "account") on update restrict on delete cascade'
        );
      });
      
      it('should drop a foreign key (4)', () => {
        expect(table.DropReference('customer_ref')).toBe(
          'alter table "s1"."orders" drop constraint "customer_ref"'
        );
      });

      describe('ignore tests', () => {

        it('should rename column from created_date to order_date (6)', () => {
          expect(table.RenameColumn('created_date', 'order_date', { ignore: true })).toBe(
            'alter table if exists "s1"."orders" rename column "created_date" to "order_date"'
          );
        });
        
        it('should change column delivery_name', () => {
          expect(table.ChangeColumn('delivery_name', { ignore: true })).toBe(
            'alter table if exists "s1"."orders" alter "delivery_name" varchar(35) not null default \'\''
          );
        });
        
        it('should drop column delivery_name', () => {
          expect(table.DropColumn('delivery_name', { ignore: true })).toBe(
            'alter table if exists "s1"."orders" drop column "delivery_name"'
          );
        });
        
        it('should add column invoice_name', () => {
          expect(table.AddColumn('invoice_name', { ignore: true })).toBe(
            'alter table if exists "s1"."orders" add column "billing_name" varchar(35) not null default \'\''
          );
        });
        
        it('should rename table from sales_orders', () => {
          expect(table.Rename('sales_orders', { ignore: true })).toBe('alter table if exists "s1"."sales_orders" rename to "orders"');
        });
        
        it('should rename table from sales_orders in the s2 schema', () => {
          expect(table.Rename('sales_orders', { schema: 's2', ignore: true })).toEqual(
            ['alter table if exists "s2"."sales_orders" set schema "s1"', 'alter table if exists "s1"."sales_orders" rename to "orders"']
          );
        });
        
        it('should add an index (7)', () => {
          expect(table.AddIndex({ columns: ['company', 'delivery_name'], name: 'delivery_name_idx' }, { ignore: true })).toBe(
            'create index if not exists "delivery_name_idx" on "s1"."orders"("company", "delivery_name")'
          );
        });
        
        it('should drop an index (5)', () => {
          expect(table.DropIndex('company_idx', { ignore: true })).toBe(
            'drop index if exists "company_idx"'
          );
        });

        it('should add a foreign key (5)', () => {
          expect(table.AddReference({
            table: 'customers',
            columns: ['company', 'customer:account'],
            name: 'customer_ref',
            onDelete: 'cascade',
            onUpdate: 'restrict'
          }, {
            ignore: true
          })).toBe(
            'alter table if exists "s1"."orders" add constraint "customer_ref" foreign key ("company", "customer") references "customers" ("company", "account") on update restrict on delete cascade'
          );
        });
        
        it('should drop a foreign key (5)', () => {
          expect(table.DropReference('customer_ref', { ignore: true })).toBe(
            'alter table if exists "s1"."orders" drop constraint if exists "customer_ref"'
          );
        });

      });
      
    });

  });

});
