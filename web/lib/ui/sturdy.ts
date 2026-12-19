/** Translators and some extensions replace the page's text nodes. React then looks for nodes that have moved, and the whole page stops.
 *  This runs before React: a node that is no longer there is skipped, or added at the end, instead of throwing. */
export const STURDY = `(function(){var p=Node.prototype,r=p.removeChild,i=p.insertBefore;p.removeChild=function(c){return c&&c.parentNode!==this?c:r.call(this,c)};p.insertBefore=function(n,b){return i.call(this,n,b&&b.parentNode!==this?null:b)}})()`;
