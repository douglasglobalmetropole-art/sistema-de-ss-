'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {isLoopback}=require('../lib/internal-health');

test('health interno aceita somente endereços de loopback',()=>{
 for(const address of ['127.0.0.1','::1','::ffff:127.0.0.1'])assert.equal(isLoopback(address),true);
 for(const address of ['192.168.15.26','100.84.251.111','',undefined])assert.equal(isLoopback(address),false);
});
