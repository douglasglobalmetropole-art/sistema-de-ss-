'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {enabled,createReadOnly}=require('../lib/read-only-mode');

function invoke(middleware,method){
 const headers={};let statusCode;
 const res={
  set:(key,value)=>{headers[key]=value;return res;},
  status:code=>{statusCode=code;return res;},
  json:body=>({statusCode,headers,body})
 };
 let next=false;const result=middleware({method},res,()=>{next=true;});
 return {next,result};
}

test('modo somente leitura reconhece apenas true explícito',()=>{
 assert.equal(enabled('true'),true);
 assert.equal(enabled('TRUE'),true);
 assert.equal(enabled('1'),false);
 assert.equal(enabled(),false);
});

test('modo somente leitura bloqueia métodos mutáveis',()=>{
 const middleware=createReadOnly({readOnly:true});
 const blocked=invoke(middleware,'POST');
 assert.equal(blocked.next,false);
 assert.equal(blocked.result.statusCode,503);
 assert.equal(blocked.result.body.code,'SANIFLOW_READ_ONLY');
 assert.equal(invoke(middleware,'GET').next,true);
 assert.equal(invoke(middleware,'OPTIONS').next,true);
});
