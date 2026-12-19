'use strict';

function isLoopback(address){
 const value=String(address||'').toLowerCase();
 return value==='127.0.0.1'||value==='::1'||value==='::ffff:127.0.0.1';
}

module.exports={isLoopback};
