'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {createReadOnly} = require('../lib/read-only-mode');

test('modo leitura permite somente login SISCOM', () => {
 let nextCalled=false;
 createReadOnly({readOnly:true})(
  {method:'POST',url:'/api/siscom-individual/login'},
  {},
  () => { nextCalled=true; }
 );
 assert.equal(nextCalled,true);
});

test('modo leitura bloqueia outro POST', () => {
 let nextCalled=false;
 let statusCode=null;
 createReadOnly({readOnly:true})(
  {method:'POST',url:'/api/operacao'},
  {
   set() {},
   status(code) { statusCode=code; return this; },
   json() {}
  },
  () => { nextCalled=true; }
 );
 assert.equal(nextCalled,false);
 assert.equal(statusCode,503);
});
