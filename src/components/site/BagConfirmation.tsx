import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";

export function BagConfirmation({ open, onOpenChange, name }: { open: boolean; onOpenChange: (open: boolean) => void; name: string }) {
  return <Dialog open={open} onOpenChange={onOpenChange}><DialogContent className="max-w-sm text-center">
    <DialogTitle className="font-display text-3xl text-primary">Added to your bag</DialogTitle>
    <DialogDescription>{name}</DialogDescription>
    <div className="grid gap-2 pt-3">
      <Button asChild onClick={() => onOpenChange(false)}><Link to="/checkout">Proceed to Checkout</Link></Button>
      <Button asChild variant="outline" onClick={() => onOpenChange(false)}><Link to="/cart">View Cart</Link></Button>
      <Button variant="ghost" onClick={() => onOpenChange(false)}>Continue Shopping</Button>
    </div>
  </DialogContent></Dialog>;
}