export async function identity(req) {
 const id=req.headers['x-listener-id'];
 if(typeof id!=='string'||!/^[a-f0-9-]{36}$/i.test(id))throw new Error('Invalid listener session');
 return id;
}
export function cors(req,res){res.setHeader('Access-Control-Allow-Origin','*');res.setHeader('Access-Control-Allow-Methods','GET, POST, PUT, DELETE, OPTIONS');res.setHeader('Access-Control-Allow-Headers','Content-Type, Authorization, X-Listener-Id');return req.method==='OPTIONS';}
