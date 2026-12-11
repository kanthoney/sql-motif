'use strict';

const Dialect = require('./dialect');
const dialects = require('./dialects');
const ColumnSet = require('./column-set');
const Column = require('./column');
const Operator = require('./operator');
const operators = require('./operators');
const RecordSet = require('./recordset');
const Record = require('./record');
const _ = require('lodash');
const Selector = require('./selector');
const TypeExpander = require('./type-expander');
const snippet = require('./snippet');
const and = require('./and');
const Verbatim = require('./verbatim');

class Table
{
  constructor(config)
  {
    this.config = { ...config };
    if(!this.config.dialect) {
      this.dialect = dialects.default;
    } else if(this.config.dialect instanceof Dialect) {
      this.dialect = this.config.dialect;
    } else if(dialects[this.config.dialect]) {
      this.dialect = dialects[this.config.dialect];
    } else {
      this.dialect = dialects.default;
    }
    this.config.path = this.config.path || [];
    if(!_.isArray(this.config.path)) {
      this.config.path = [this.config.path];
    }
    this.config.joins = this.config.joins || [];
    if(!_.isArray(this.config.joins)) {
      this.config.joins = [this.config.joins];
    }
    const typeExpander = new TypeExpander(this.config.types);
    this.columns = config.columns instanceof ColumnSet?config.columns.reTable(this):new ColumnSet({
      table: this,
      columns: (config.columns || []).map(col => typeExpander.expand({ ...col, table: this })),
      path: []
    });
    const keyColumns = this.columns.fields(col => col.table === this && col.primaryKey);
    this.config.primaryKey = keyColumns.reduce((acc, col) => {
      if(!acc.includes(col.name)) {
        return acc.concat(col.name);
      }
      return acc;
    }, this.config.primaryKey || []);
    this.columns.fields(col => col.table === this && this.config.primaryKey.includes(col.name)).forEach(col => {
      col.primaryKey = true;
    });
    this.config.indexes = this.config.indexes || [];
    if(!_.isArray(this.config.indexes)) {
      this.config.indexes = [this.config.indexes];
    }
    this.indexes = this.config.indexes.map(index => ({
      ...index,
      columns: _.isString(index.columns)?[index.columns]:index.columns
    }));
    this.config.references = this.config.references || [];
    if(!_.isArray(this.config.references)) {
      this.config.references = [this.config.references];
    }
    this.references = this.config.references.map(ref => {
      let columns = ref.columns || [];
      if(_.isPlainObject(columns)) {
        columns = Object.keys(columns).map(k => [k, columns[k]]);
      } else if(_.isString(columns)) {
        columns = [columns];
      }
      return { ...ref, columns };
    });
    this.joins = [];
    this.onFields = [];
    this.config.joins.forEach(spec => {
      let join = {...spec};
      if(spec.table instanceof Table) {
        join.name = spec.name || spec.table.config.name;
        join.table = new Table({
          ...spec.table.config,
          columns: spec.table.columns.concat((spec.columns || []).map(col => typeExpander.expand({ ...col, table: spec.table }))),
          alias: spec.alias || spec.table.config.alias,
          path: this.config.path.concat(spec.path || join.name),
          parent: this
        });
      } else {
        join.name = spec.name || spec.config.name;
        join.table = new Table({
          ...spec.table,
          columns: spec.table.columns.concat(spec.columns || []),
          alias: spec.alias,
          path: this.config.path.concat(spec.path || join.name || []),
          parent: this
        });
      }
      let { on, where } = [].concat(spec.on || []).reduce((acc, on) => {
        let left, right;
        if(_.isPlainObject(on)) {
          acc.where = Object.assign(acc.where || {}, on);
          return acc;
        }
        if(_.isString(on)) {
          const m = /([^:]+):([^:]+)/.exec(on);
          if(m) {
            left = m[1];
            right = m[2];
          } else {
            left = on;
            right = on;
          }
        } else {
          left = on[0];
          right = on[1];
        }
        const leftCol = left instanceof Verbatim?left:left instanceof Function?left:join.table.column(left);
        const rightCol = right === null?operators.eq(null):right instanceof Verbatim?right:right instanceof Function?right:this.column(right);
        if(leftCol && rightCol) {
          if(!(leftCol instanceof Function) && !(rightCol instanceof Function)) {
            leftCol.joinCol = rightCol;
            rightCol.joinedTo.push(leftCol.table.config.path.concat(leftCol.subTableColPath || leftCol.path));
          }
          acc.on = acc.on.concat({ left: leftCol, right: rightCol, join });
        } else {
          console.warn(
            `Problem creating join for table ${this.config.name} with left column '${left}' and right column '${right}'`
          );
        }
        return acc;
      }, { on: [] });
      if(where) {
        join.table.onWhere = where;
      }
      on.forEach(on => {
        this.onFields.push(on);
      });
      this.joins.push(join);
    });
    this.joinedMap = {};
  }

  escape(s, context)
  {
    return this.dialect.escape(s, context);
  }

  escapeId(s)
  {
    return this.dialect.escapeId(s);
  }

  name()
  {
    return this.escapeId(this.config.name);
  }

  fullName()
  {
    if(this.config.schema) {
      return `${this.escapeId(this.config.schema)}.${this.name()}`;
    }
    return this.name();
  }

  fullNameAs()
  {
    if(this.config.alias) {
      return `${this.fullName()} as ${this.escapeId(this.config.alias)}`;
    }
    return this.fullName();
  }

  as()
  {
    if(this.config.alias) {
      return this.escapeId(this.config.alias);
    }
    return this.fullName();
  }

  join(config)
  {
    return new Table({
      ...this.config,
      columns: this.columns,
      joins: this.config.joins.concat(config)
    });
  }

  subquery(config)
  {
    config = config || {};
    const selector = new Selector(config.selector);
    const subTable = config.columns?this.extend({ columns: config.columns }):this;
    const table = new Table({
      ...this.config,
      alias: config.alias || `${this.config.alias || this.config.name}_subquery`,
      columns: [],
      joins: [],
      subtable: {
        type: 'subquery',
        table: subTable,
        selector,
        query: config.query
      }
    });
    table.columns = subTable.columns.subTable(selector, table, true, true);
    return table;
  }

  view(config)
  {
    config = config || {};
    const selector = new Selector(config.selector);
    const subTable = config.columns?this.extend({ columns: config.columns }):this;
    const table = new Table({
      ...this.config,
      name: config.name || `${this.config.name}_view`,
      schema: config.schema || this.config.schema,
      columns: [],
      joins: [],
      subtable: {
        type: 'view',
        table: subTable,
        selector,
        query: config.query
      }
    });
    table.columns = subTable.columns.subTable(selector, table, true, true);
    return table;
  }

  from(options)
  {
    options = options || {};
    let clause = this.fullNameAs();
    if(this.config.subtable && this.config.subtable.type === 'subquery') {
      if(_.isString(this.config.subtable.query)) {
        clause = `( ${this.config.subtable.query} ) as ${this.escapeId(this.config.alias)}`;
      } else if(_.isFunction(this.config.subtable.query)) {
        clause = `( ${this.config.subtable.query({
          table: this.config.subtable.table,
          selector: this.config.subtable.selector,
          sql: this.dialect.template(),
          context: options.context
        })} ) as ${this.escapeId(this.config.alias)}`;
      } else {
        clause = `( ${this.config.subtable.table.SelectWhere(this.config.subtable.selector)} ) as ${this.escapeId(this.config.alias)}`;
      }
    }
    if(options.joins && options.joins !== '*') {
      if(!_.isArray(options.joins)) {
        options.joins = [options.joins];
      }
    }
    let where;
    if(options.onWhere || this.onWhere) {
      where = Object.assign({}, this.onWhere, options.onWhere);
    }
    const joins = this.joins.reduce((acc, join) => {
      if(options.joins && options.joins !== '*' && !options.joins.includes(join.name)) {
        return acc;
      }
      let clause;
      switch(join.type) {
        case 'left':
        clause = 'left join';
        break;

        case 'right':
        clause = 'right join';
        break;

        case 'outer':
        clause = 'outer join';
        break;

        default:
        clause = 'inner join';
        break;
      }
      acc.clause += ` ${clause} ${join.table.from({ ...options, brackets: true, onWhere: _.get(where, join.path || join.name) })}`;
      let onArray = [];
      const subWhere = _.get(where, join.path || join.name);
      if(subWhere) {
        onArray = onArray.concat(join.table.columns.whereArray(subWhere));
      }
      const ons = table => {
        return this.onFields.reduce((acc, on) => {
          const sql = table.dialect.template(options.context);
          if(on.left instanceof Function || (on.left.table === table && (!options.joins || options.joins === '*' || options.joins.includes(on.join.name)))) {
            let left = on.left instanceof Function?on.left({ table, context: options.context, sql }):on.left.SQL(false, options.context),
            right = on.right instanceof Function?on.right({ table: this, context: options.context, sql }):on.right.SQL(false, options.context);
            if(right instanceof Array) {
              right = operator.or(right);
            }
            if(!(right instanceof Operator)) {
              right = operators.eq(Verbatim(right));
            }
            acc.push(right.clause(this.dialect, Verbatim(left), this, options.context));
          }
          return acc;
        }, []).concat(table.joins.reduce((acc, join) => {
          return acc.concat(ons(join.table));
        }, []));
      }
      onArray = onArray.concat(ons(join.table));
      if(onArray.length > 0) {
        acc.clause += ` on ${onArray.join(' and ')}`;
      } else {
        acc.clause += ` on 1 = 1`;
      }
      return acc;
    }, { clause: '', on: [] });
    clause += joins.clause;
    /*const onArray = this.onFields.reduce((acc, on) => {
      if(!options.joins || options.joins === '*' || options.joins.includes(on.join.name)) {
        acc.push(`${on.left.sql.fullName} = ${on.right.sql.fullName}`);
      }
      return acc;
    }, joins.on);
    if(onArray.length > 0) {
      clause += ` on ${onArray.join(' and ')}`;
    }*/
    if(options.brackets && joins.clause) {
      return `(${clause})`;
    }
    return clause;
  }

  From(options)
  {
    return `from ${this.from(options)}`;
  }

  on(where, options = {})
  {
    const { context } = options;
    const sql = this.dialect.template(context);
    let on = this.onFields.map(field => {
      let left, right;
      if(field.left instanceof Function) {
        left = field.left({ sql, context, table: field.join.table });
      } else {
        left = field.left.sql.fullName;
      }
      if(field.right instanceof Function) {
        right = field.right({ sql, context, table: this });
      } else {
        right = field.right.sql.fullName;
      }
      if(right instanceof Array) {
        right = operators.or(right);
      }
      if(!(right instanceof Operator)) {
        right = operators.eq(Verbatim(right));
      }
      return right.clause(this.dialect, Verbatim(left), this, context);
    });
    if(where) {
      on = on.concat(this.columns.whereArray(where));
    }
    return on.join(' and ') || '1 = 1';
  }

  On(where, options)
  {
    let clause = this.on(where, options);
    if(clause) {
      return `on ${clause}`;
    }
    return '';
  }

  columnName(alias)
  {
    const col = this.column(alias);
    if(col instanceof Column && !col.calc) {
      return col.sql.fullName;
    }
    return '';
  }

  column(alias, subTable)
  {
    if(!subTable) {
      alias = this.config.path.concat(alias).join('_');
    }
    return this.columns.fieldFromAlias(alias) || this.joins.reduce((acc, join) => {
      if(acc !== undefined) {
        return acc;
      }
      return join.table.column(alias, true);
    }, undefined);
  }

  tables(options)
  {
    options = options || {};
    return [this].concat(this.joins.reduce((acc, join) => {
      if((options.writeable && join.readOnly) || (options.joins && options.joins !== '*' && !options.joins.includes(join.name))) {
        return acc;
      }
      return acc.concat(join.table.tables(options));
    }, []));
  }

  select(selector, options = {})
  {
    return this.selectArray(selector, options).map(field => {
      return field.SQL(true, options.context);
    }).join(', ');
  }

  selectArray(selector, options)
  {
    if(!(selector instanceof Selector)) {
      return this.selectArray(new Selector(selector), options);
    }
    options = options || {};
    if(options.joins && options.joins !== '*') {
      if(!_.isArray(options.joins)) {
        options.joins = [options.joins];
      }
    }
    return this.columns.fields(selector).concat(
      this.joins.reduce((acc, join) => {
        if(options.joins && options.joins !== '*' && !options.joins.includes(join.name)) {
          return acc;
        }
        const newSelector = selector.passesJoin(join);
        if(newSelector) {
          return acc.concat(join.table.selectArray(newSelector, options));
        }
        return acc;
      }, [])
    );
  }

  Select(selector, options = {})
  {
    return `${this.addQualifier('select', options)} ${this.select(selector, options)}`;
  }

  selectWhere(selector, where, options = {})
  {
    if(where) {
      return this.addOptions(`${this.select(selector, options)} ${this.From(options)} ${this.Where(where, options)}`, options);
    }
    return this.addOptions(`${this.select(selector, options)} ${this.From(options)}`, options);
  }

  SelectWhere(selector, where, options = {})
  {
    return `${this.addQualifier('select', options)} ${this.selectWhere(selector, where, options)}`;
  }

  selectWhereKey(selector, where, options = {})
  {
    if(where) {
      return this.addOptions(`${this.select(selector, options)} ${this.From(options)} ${this.WhereKey(where, options)}`, options);
    }
    return this.addOptions(`${this.select(selector, options)} ${this.From(options)}`, options);
  }

  SelectWhereKey(selector, where, options = {})
  {
    return `${this.addQualifier('select', options)} ${this.selectWhereKey(selector, where, options)}`;
  }

  selectWhereMainKey(selector, where, options = {})
  {
    if(where) {
      return this.addOptions(`${this.select(selector, options)} ${this.From(options)} ${this.WhereKey(where, { ...options, joins: [] })}`, options);
    }
    return this.addOptions(`${this.select(selector, options)} ${this.From(options)}`, options);
  }

  SelectWhereMainKey(selector, where, options)
  {
    return `${this.addQualifier('select', options)} ${this.selectWhereMainKey(selector, where, options)}`;
  }

  setArray(record, options = {})
  {
    options.table = options.table || this;
    return this.columns.setArray(record, options).concat(this.joins.reduce((acc, join) => {
      if(join.readOnly || (options.joins && options.joins !== '*' && !options.joins.includes(join.name))) {
        return acc;
      }
      const subRecord = _.get(record, join.name);
      return acc.concat(join.table.setArray(subRecord, options));
    }, []));
  }

  set(record, options)
  {
    return this.setArray(record, options).join(', ');
  }

  setNonKey(record, options)
  {
    return this.set(record, { ...options, selector: col => !col.primaryKey, safe: false });
  }

  Set(record, options)
  {
    const clause = this.set(record, options);
    if(clause) {
      return `set ${clause}`;
    }
    return '';
  }

  SetNonKey(record, options)
  {
    const clause = this.setNonKey(record, options);
    if(clause) {
      return `set ${clause}`;
    }
    return '';
  }

  insertColumns(options = {})
  {
    return this.columns.fields(options.selector).reduce((acc, col) => col.calc?acc:acc.concat(col.sql.name), []).join(', ');
  }

  insertValues(record, options = {})
  {
    if(record instanceof RecordSet) {
      return this.insertValues(record.toObject({ noSubrecords: true, mapJoined: true, includeJoined: true, noReducer: true }));
    }
    if(record instanceof Record) {
      return record.insertValues();
    }
    if(_.isArray(record)) {
      return record.map(record => this.insertValues(record)).join(', ');
    }
    const values = this.columns.fields(options.selector).reduce((acc, col) => {
      if(col.calc) {
        return acc;
      }
      const value = _.get(record, col.path);
      if(value === undefined) {
        return acc.concat(this.dialect.options.insertDefault || 'default');
      }
      if(value instanceof Function) {
        return acc.concat(this.dialect.escape(value({ sql: this.dialect.template(options.context), table: this, col, context: options.context })));
      }
      if(col.storeAs instanceof Function) {
        return acc.concat(this.dialect.escape(col.storeAs(value)));
      }
      return acc.concat(this.dialect.escape(value));
    }, []);
    return `(${values.join(', ')})`;
  }

  insert(record, options = {})
  {
    const values = this.insertValues(record, options);
    if(values) {
      return `${this.fullName()} (${this.insertColumns(options)}) values ${values}`;
    }
    return '';
  }

  Insert(record, options = {})
  {
    const q = this.insert(record, options);
    if(q) {
      return `${this.addQualifier('insert', options)} into ${q}`;
    }
    return '';
  }

  InsertIgnore(record, options = {})
  {
    return this.dialect.insertIgnore(this, record, options);
  }

  replace(record, options)
  {
    return this.insert(record, options);
  }

  Replace(record, options)
  {
    const replace = this.replace(record, options);
    if(replace) {
      return `${this.addQualifier('replace', options)} into ${replace}`;
    }
    return '';
  }

  whereArray(record, options = {})
  {
    options.table = options.table || this;
    if(record[and]) {
      let clauses = this.whereArray(record[and], { ...options, brackets: true, op: 'and' });
      if(clauses.length === 1) {
        clauses = clauses[0];
      } else if(clauses.length > 0) {
        clauses = `(${clauses.join(' and ')})`;
      }
      return this.whereArray({ ...record, [and]: null }, options).concat(clauses);
    }
    if(record[snippet]) {
      let clauses = this.whereArray(record[snippet], { ...options, op: 'or', brackets: true });
      if(clauses.length === 1) {
        clauses = clauses[0];
      } else if(clauses.length > 0) {
        clauses = `(${clauses.join(' or ')})`;
      }
      return this.whereArray({ ...record, [snippet]: null }).concat(clauses);
    }
    return this.columns.whereArray(record, options)
      .concat(this.joins.reduce((acc, join) => {
        if(options.joins && options.joins !== '*' && !options.joins.includes(join.name)) {
          return acc;
        }
        const subRecord = _.get(record, join.path || join.name);
        const where = join.table.where(subRecord || {}, {
            ...options,
          joined: _.get(options.joined, join.path || join.name),
          safe: options.safe && !join.readOnly,
          brackets: _.isArray(subRecord),
        default: ''
        });
        if(!where) {
          return acc;
        }
        return acc.concat(where);
      }, []));
  }

  where(record, options)
  {
    options = { default: '', ...options };
    const clauses = this.whereArray(record, options);
    if(clauses.length === 0) {
      return options.default;
    }
    if(options.brackets && clauses.length > 1) {
      return `(${clauses.join(' and ')})`;
    }
    return clauses.join(' and ');
  }

  whereKey(record, options)
  {
    return this.where(record, { ...options, selector: col => col.primaryKey });
  }

  Where(record, options)
  {
    return `where ${this.where(record, { default: '1 = 1', ...options })}`;
  }

  WhereKey(record, options)
  {
    return `where ${this.whereKey(record, { default: '1 = 1', ...options })}`;
  }

  whereKeySafe(record, options)
  {
    return this.whereKey(record, { ...options, safe: true });
  }

  WhereKeySafe(record, options)
  {
    return `where ${this.whereKeySafe(record, options)}`;
  }

  whereSafe(record, options)
  {
    return this.where(record, { ...options, safe: true });
  }

  WhereSafe(record, options)
  {
    return `where ${this.whereSafe(record, options)}`;
  }

  having(record, options)
  {
    return this.where(record, { having: true, ...options });
  }

  Having(record, options)
  {
    return `having ${this.having(record, options)}`;
  }

  update(record, old, options)
  {
    options = options || {};
    if(this.dialect.options.singleTableUpdate) {
      options.joins = [];
    }
    if(old) {
      const setClause = this.Set(record, { ...options, selector: '*', safe: false });
      if(!setClause) {
        return '';
      }
      return this.addOptions(`${this.from(options)} ${setClause} ${this.WhereKey(old, options)}`, options);
    } else {
      const setClause = this.SetNonKey(record, { ...options, safe: false });
      if(!setClause) {
        return '';
      }
      return this.addOptions(`${this.from(options)} ${setClause} ${this.WhereKey(record, options)}`, options);
    }
    return '';
  }

  Update(record, old, options = {})
  {
    return `${this.addQualifier('update', options)} ${this.update(record, old, options)}`;
  }

  updateWhere(record, where, options = {})
  {
    options = options || {};
    if(this.dialect.options.singleTableUpdate) {
      options.joins = [];
    }
    let q;
    const setClause = this.Set(record, { ...options, selector: '*' });
    if(!setClause) {
      return '';
    }
    return this.addOptions(`${this.from(options)} ${setClause} ${this.Where(where, options)}`, options);
  }

  UpdateWhere(record, where, options = {})
  {
    return `${this.addQualifier('update', options)} ${this.updateWhere(record, where, options)}`;
  }

  updateSafe(record, old, options = {})
  {
    return this.update(record, old, { ...options, safe: true });
  }

  UpdateSafe(record, old, options = {})
  {
    return this.Update(record, old, { ...options, safe: true });
  }

  updateWhereSafe(record, where, options = {})
  {
    return this.updateWhere(record, where, { ...options, safe: true });
  }

  UpdateWhereSafe(record, where, options = {})
  {
    return this.UpdateWhere(record, where, { ...options, safe: true });
  }

  delete(record = {}, options = {})
  {
    options = { selector: col => col.primaryKey, ...options };
    if(this.dialect.options.singleTableDelete) {
      options.joins = [];
      return `${this.From(options)} ${this.Where(record, options)}`;
    }
    const tables = this.tables({ ...options, writeable: true }).map(table => table.as()).join(', ');
    return this.addOptions(`${tables} ${this.From(options)} ${this.Where(record, options)}`, options);
  }

  Delete(record = {}, options = {})
  {
    return `${this.addQualifier('delete', options)} ${this.delete(record, options)}`;
  }

  deleteWhere(record = {}, options = {})
  {
    if(this.dialect.options.singleTableDelete) {
      options.joins = [];
      return `${this.From(options)} ${this.Where(record, options)}`;
    }
    const tables = this.tables({ ...options, writeable: true }).map(table => table.as()).join(', ');
    return this.addOptions(`${tables} ${this.From(options)} ${this.Where(record, options)}`, options);
  }

  DeleteWhere(record = {}, options = {})
  {
    return `${this.addQualifier('delete', options)} ${this.deleteWhere(record, options)}`;
  }

  deleteSafe(record = {}, options = {})
  {
    return this.delete(record, { ...options, safe: true });
  }

  DeleteSafe(record = {}, options = {})
  {
    return `${this.addQualifier('delete', options)} ${this.deleteSafe(record, options)}`;
  }

  deleteWhereSafe(record = {}, options = {})
  {
    return this.deleteWhere(record, { ...options, safe: true });
  }

  DeleteWhereSafe(record = {}, options = {})
  {
    return `${this.addQualifier('delete', options)} ${this.deleteWhereSafe(record, options)}`;
  }

  addOptions(q, options = {})
  {
    if(options.groupBy) {
      q = `${q} ${this.GroupBy(options.groupBy)}`;
    }
    if(options.having) {
      q = `${q} ${this.Having(options.having)}`;
    }
    if(options.orderBy) {
      q = `${q} ${this.OrderBy(options.orderBy)}`;
    }
    if(options.limit) {
      if(options.start) {
        q = `${q} ${this.Limit(options.start, options.limit)}`;
      } else {
        q = `${q} ${this.Limit(options.limit)}`;
      }
    }
    return q;
  }

  addQualifier(keyword, options = {})
  {
    if(!options.qualifier) {
      return keyword;
    }
    if(options.qualifier instanceof Array) {
      return `${keyword} ${options.qualifier.join(' ')}`;
    }
    return `${keyword} ${options.qualifier}`;
  }

  columnDataType(col)
  {
    let s = `${col.type}`;
    if(col.notNull) {
      s += ' not null';
    }
    if(col.default !== undefined && !_.isFunction(col.default)) {
      s += ` default ${this.escape(col.default)}`;
    }
    return s;
  }

  createColumn(col)
  {
    if(col.calc) {
      return null;
    }
    return `${col.sql.name} ${this.columnDataType(col)}`;
  }

  createColumnsArray()
  {
    return this.columns.fields(col => col.table === this).reduce((acc, col) => {
      let s = this.createColumn(col);
      if(s) {
        return acc.concat(s);
      }
      return acc;
    }, []);
  }

  createColumns()
  {
    return this.createColumnsArray().join(', ');
  }

  createPrimaryKeyArray()
  {
    return this.config.primaryKey.reduce((acc, name) => {
      return acc.concat(this.columns.fields(col => col.table === this && col.name === name).map(col => col.sql.name));
    }, []);
  }

  createPrimaryKey()
  {
    const a = this.createPrimaryKeyArray();
    if(a.length > 0) {
      return `primary key(${a.join(', ')})`;
    }
    return '';
  }

  createIndex(index)
  {
    let s = 'index';
    if(index.unique) {
      s = 'unique ' + s;
    }
    if(index.name) {
      s += ` ${this.escapeId(index.name)}`;
    }
    let cols = [].concat(index.columns).reduce((acc, name) => {
      const col = this.column(name);
      if(col instanceof Column) {
        return acc.concat(col.sql.name);
      }
      return acc;
    }, []);
    if(cols.length === 0) {
      return null;
    }
    s += `(${cols.join(', ')})`;
    return s;
  }

  createIndexesArray()
  {
    if(this.dialect.options.noIndexesInCreate) {
      return [];
    }
    return this.indexes.reduce((acc, index) => {
      const s = this.createIndex(index);
      if(s) {
        return acc.concat(s);
      }
      return acc;
    }, []);
  }

  createTableIndexes()
  {
    return this.createIndexesArray().join(', ');
  }

  createForeignKey(ref)
  {
    return this.dialect.createForeignKey(this, ref);
  }

  createForeignKeysArray()
  {
    return this.references.reduce((acc, ref) => {
      const s = this.createForeignKey(ref);
      if(s) {
        return acc.concat(s);
      }
      return acc;
    }, []);
  }

  createForeignKeys()
  {
    return this.createForeignKeysArray().join(', ');
  }

  createArray()
  {
    return [].concat(
      this.createColumnsArray(),
      this.createIndexesArray(),
      this.createPrimaryKey() || [],
      this.createForeignKeysArray()
    );
  }

  create()
  {
    if(this.config.subtable && this.config.subtable.type === 'view') {
      let query = `${this.fullName()} as `;
      if(_.isString(this.config.subtable.query)) {
        query += this.config.subtable.query;
      } else if(_.isFunction(this.config.subtable.query)) {
        query += this.config.subtable.query({
          table: this.config.subtable.table,
          selector: this.config.subtable.selector,
          sql: this.dialect.template()
        });
      } else {
        query += this.config.subtable.table.SelectWhere(this.config.subtable.selector);
      }
      return query;
    }
    return `${this.fullName()} (${this.createArray().join(', ')})`;
  }

  Create()
  {
    if(this.config.subtable && this.config.subtable.type === 'view') {
      return `create view ${this.create()}`;
    }
    return `create table ${this.create()}`;
  }

  CreateTemp()
  {
    return `create temporary table ${this.create()}`;
  }

  CreateIfNotExists()
  {
    return `create table if not exists ${this.create()}`;
  }

  CreateTempIfNotExists()
  {
    return `create temporary table if not exists ${this.create()}`;
  }

  drop()
  {
    return this.fullName();
  }

  Drop()
  {
    return `drop table ${this.drop()}`;
  }

  DropIfExists()
  {
    return `drop table if exists ${this.drop()}`;
  }

  dropPrimaryKey()
  {
    return `${this.fullName()} drop primary key`;
  }

  DropPrimaryKey()
  {
    return `alter table ${this.dropPrimaryKey()}`;
  }

  addPrimaryKey(options)
  {
    return this.dialect.addPrimaryKey(this, options);
  }

  AddPrimaryKey(options = {})
  {
    return this.dialect.AddPrimaryKey(this, options);
  }

  addColumn(name, options)
  {
    return this.dialect.addColumn(this, name, options);
  }

  addColumnIfNotExists(name, options)
  {
    return this.dialect.addColumnIfNotExists(this, name, options);
  }

  AddColumn(name, options)
  {
    return this.dialect.AddColumn(this, name, options);
  }

  AddColumnIfNotExists(name, options)
  {
    return this.dialect.AddColumnIfNotExists(this, name, options);
  }

  dropColumn(name, options)
  {
    return this.dialect.dropColumn(this, name, options);
  }

  dropColumnIfExists(name, options)
  {
    return this.dialect.dropColumnIfExists(this, name, options);
  }

  DropColumn(name, options)
  {
    return this.dialect.DropColumn(this, name, options);
  }

  DropColumnIfExists(name, options)
  {
    return this.dialect.DropColumnIfExists(this, name, options);
  }

  renameColumn(oldName, name, options)
  {
    return this.dialect.renameColumn(this, column, oldName, options);
  }

  RenameColumn(oldName, name, options)
  {
    return this.dialect.RenameColumn(this, oldName, name, options);
  }

  changeColumn(column, options = {})
  {
    if(column instanceof Column) {
      return this.dialect.changeColumn(this, column, options);
    } else if(column instanceof ColumnSet) {
      const clauses = column.columnList().map(col => {
        return this.dialect.changeColumn(this, col, options);
      });
      if(clauses) {
        return clauses.join(", ");
      }
    } else if(this.column) {
      return this.changeColumn(this.column(column), options);
    }
  }

  ChangeColumn(name, options = {})
  {
    return this.dialect.ChangeColumn(this, name, options);
  }

  rename(oldName, options)
  {
    return this.dialect.rename(this, oldName, options);
  }

  Rename(oldName, options)
  {
    return this.dialect.Rename(this, oldName, options);
  }

  dropIndex(name)
  {
    return this.dialect.dropIndex(this, name, options);
  }

  DropIndex(name, options)
  {
    return this.dialect.DropIndex(this, name, options);
  }

  dropIndexIfExists(name)
  {
    return this.dialect.dropIndexIfExists(this, name, options);
  }

  DropIndexIfExists(name, options)
  {
    return this.dialect.DropIndexIfExists(this, name, options);
  }

  addIndex(spec, options)
  {
    return this.dialect.addIndex(this, spec, options);
  }

  AddIndex(spec, options)
  {
    return this.dialect.AddIndex(this, spec, options);
  }

  addReference(spec, options)
  {
    return this.dialect.addReference(this, spec, options);
  }

  AddReference(spec, options)
  {
    return this.dialect.AddReference(this, spec, options);
  }

  dropReference(name, options)
  {
    return this.dialect.dropReference(this, name, options);
  }

  DropReference(name, options)
  {
    return this.dialect.DropReference(this, name, options);
  }

  dropReferenceIfExists(name, options)
  {
    return this.dialect.dropReferenceIfExists(this, name, options);
  }

  DropReferenceIfExists(name, options)
  {
    return this.dialect.DropReferenceIfExists(this, name, options);
  }

  groupBy(fields, options = {})
  {
    fields = [].concat(_.isNil(fields)?[]:fields);
    if(fields.length === 0) {
      fields = this.config.primaryKey;
    }
    return fields.reduce((acc, key) => {
      let field = this.columns.fieldFromName(key) || this.column(key) || this.selectArray(key);
      if(field instanceof ColumnSet) {
        field = field.columnList();
      }
      if(field instanceof Array) {
        return [...acc, ...field];
      }
      return acc.concat(field);
    }, []).map(col => col.SQL(false, options.context)).join(', ');
  }

  GroupBy(fields, options = {})
  {
    const clause = this.groupBy(fields, options);
    if(clause) {
      return `group by ${clause}`;
    }
    return '';
  }

  orderBy(fields, options = {})
  {
    if(!fields) {
      fields = this.config.primaryKey;
    }
    if(!_.isArray(fields)) {
      fields = [fields];
    }
    return fields.reduce((acc, field) => {
      let dir = 'asc';
      if(typeof field === 'string') {
        const m = /^(.+)\s+(asc|desc)$/i.exec(field);
        if(m) {
          field = m[1];
          dir = m[2];
        }
        let col = this.columns.fieldFromName(field);
        if(col) {
          return acc.concat({ col, dir });
        }
        col = this.column(field);
        if(col instanceof Column) {
          return acc.concat({ col, dir });
        } else if(col instanceof ColumnSet) {
          return [...acc, ...col.columnList().map(col => ({ col, dir }))];
        }
      }
      return acc.concat(this.selectArray(field).reduce((acc, col) => {
        if(_.get(field, col.fullPath) === 'desc') {
          return acc.concat({ col, dir: 'desc' });
        } else {
          return acc.concat({ col, dir: 'asc' });
        }
      }, []));
    }, []).map(({ col, dir }) => `${col.SQL(false, options.context)} ${dir}`).join(', ');
  }

  OrderBy(fields, options = {})
  {
    const clause = this.orderBy(fields, options);
    if(clause) {
      return `order by ${clause}`;
    }
    return '';
  }

  limit(start, count)
  {
    return this.dialect.limit(start, count);
  }

  Limit(start, count)
  {
    let s = this.limit(start, count);
    if(s) {
      return `limit ${s}`;
    }
  }

  toRecordSet(record, options)
  {
    if(record instanceof RecordSet) {
      return record;
    }
    const r = new RecordSet(this, options);
    r.addRecord(record);
    return r;
  }

  validate(record, options)
  {
    return this.toRecordSet(record, { noMerge: true }).validate(options);
  }

  validateKey(record, options)
  {
    return this.validate(record, { ...options, selector: col => col.primaryKey });
  }

  validateAsync(record, options)
  {
    return this.toRecordSet(record, { noMerge: true }).validateAsync(options);
  }

  validateKeyAsync(record, options)
  {
    return this.validateAsync(record, { ...options, selector: col => col.primaryKey });
  }

  fill(record, options)
  {
    return this.toRecordSet(record, { noMerge: true }).fill(options);
  }

  fillAsync(record, options)
  {
    return this.toRecordSet(record, { noMerge: true }).fillAsync(options);
  }

  collate(lines, options = {})
  {
    const r = new RecordSet(this, options);
    const result = r.addSQLResult(lines);
    if(options.json) {
      return result.toJSON();
    }
    return result;
  }

  extend(config)
  {
    config = config || {};
    const typeExpander = new TypeExpander(this.config.types);
    return new Table({
      ...this.config,
      ...config,
      columns: this.columns.concat((config.columns || []).map(col => typeExpander.expand({ ...col, table: this }))),
      indexes: this.config.indexes.concat(config.indexes || []),
      references: this.config.references.concat(config.references || []),
      joins: this.config.joins.concat(config.joins || [])
    });
  }
};

module.exports = Table;

