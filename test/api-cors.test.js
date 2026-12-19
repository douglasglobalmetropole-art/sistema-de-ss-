'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {parseOrigins,apiPath,createCors}=require('../lib/api-cors');

function invoke(middleware,{path='/api/health',method='GET',origin}={}){
 const headers={};let statusCode;
 const req={path,method,get:name=>name.toLowerCase()==='origin'?origin:undefined};
 const res={
  vary:name=>{headers.vary=name;return res;},set:(name,value)=>{headers[name]=value;return res;},
  status:code=>{statusCode=code;return res;},json:body=>({statusCode,headers,body}),end:()=>({statusCode,headers})
 };
 let next=false;const result=middleware(req,res,()=>{next=true;});
 return {next,result,headers,statusCode};
}

test('origens CORS exigem URL de origem explícita',()=>{
 assert.deepEqual([...parseOrigins('https://front-hml.example, invalida, https://front-hml.example/path')],['https://front-hml.example']);
 assert.equal(apiPath('/ODVV/api/pesquisa-global'),'/api/pesquisa-global');
});

test('preflight só é aceito para origem autorizada',()=>{
 const middleware=createCors({origins:new Set(['https://front-hml.example'])});
 const accepted=invoke(middleware,{method:'OPTIONS',origin:'https://front-hml.example'});
 assert.equal(accepted.statusCode,204);
 assert.equal(accepted.headers['Access-Control-Allow-Origin'],'https://front-hml.example');
 const denied=invoke(middleware,{method:'OPTIONS',origin:'https://other.example'});
 assert.equal(denied.statusCode,403);
});

test('requisição sem Origin continua no fluxo normal',()=>{
 const result=invoke(createCors({origins:new Set(['https://front-hml.example'])}));
 assert.equal(result.next,true);
});
