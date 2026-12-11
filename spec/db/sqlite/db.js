'use strict';

const sqlite = require('better-sqlite3');
const _ = require('lodash');

module.exports = class DB
{
  constructor()
  {
    this.db = sqlite(':memory:');
  }

  async query(q)
  {
    const db = this.db;
    if(q instanceof Array) {
      const chunks = _.chunk(q, 10);
      const it = chunks[Symbol.iterator]();
      const next = acc => {
        const n = it.next();
        if(n.done) {
          return acc;
        }
        return Promise.all(n.value.map(q => this.query(q))).then(results => {
          return next(acc.concat(results));
        });
      }
      return next([]);
    }
    const statement = db.prepare(q);
    try {
      if(statement.reader) {
        return statement.all();
      } else {
        return statement.run();
      }
    } catch(err) {
      console.log(q);
      throw err;
    };
  }
}
