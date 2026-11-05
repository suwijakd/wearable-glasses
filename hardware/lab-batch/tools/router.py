"""Tiny single-layer grid router (A*, 8-connected) for short local links on a pcbnew board.

Obstacles are rasterised from pads, tracks and vias of other nets, inflated by clearance + half the track width,
plus the board edge. It only finds a path on one layer between two points; anything harder is left to the
designer (the link simply stays as ratsnest).
"""
import heapq
import math

import numpy as np
import pcbnew

G = 0.05  # grid step, mm


def mm(v):
    return pcbnew.ToMM(v)


class Router:
    def __init__(self, board, bounds, clearance=0.15, edge=0.25):
        self.b = board
        self.bounds = bounds  # (x0, y0, x1, y1) of the copper area
        self.clr = clearance
        self.edge = edge

    def _grid(self, win, layer, net, w):
        x0, y0, x1, y1 = win
        nx, ny = int(round((x1 - x0) / G)) + 1, int(round((y1 - y0) / G)) + 1
        blocked = np.zeros((ny, nx), dtype=bool)
        xs = x0 + np.arange(nx) * G
        ys = y0 + np.arange(ny) * G
        X, Y = np.meshgrid(xs, ys)
        inf = self.clr + w / 2
        bx0, by0, bx1, by1 = self.bounds
        e = self.edge + w / 2
        blocked |= (X < bx0 + e) | (X > bx1 - e) | (Y < by0 + e) | (Y > by1 - e)

        def rect(l, t, r, btm, pad=inf):
            if r + pad < x0 or l - pad > x1 or btm + pad < y0 or t - pad > y1:
                return
            blocked[(X >= l - pad) & (X <= r + pad) & (Y >= t - pad) & (Y <= btm + pad)] = True

        def capsule(ax, ay, bx, by, r):
            if max(ax, bx) + r < x0 or min(ax, bx) - r > x1 or max(ay, by) + r < y0 or min(ay, by) - r > y1:
                return
            dx, dy = bx - ax, by - ay
            L2 = dx * dx + dy * dy
            if L2 == 0:
                d2 = (X - ax) ** 2 + (Y - ay) ** 2
            else:
                t = np.clip(((X - ax) * dx + (Y - ay) * dy) / L2, 0, 1)
                d2 = (X - (ax + t * dx)) ** 2 + (Y - (ay + t * dy)) ** 2
            blocked[d2 <= r * r] = True

        for fp in self.b.GetFootprints():
            for pd in fp.Pads():
                if not pd.IsOnLayer(layer) and pd.GetAttribute() not in (pcbnew.PAD_ATTRIB_PTH, pcbnew.PAD_ATTRIB_NPTH):
                    continue
                if pd.GetNetname() == net and net:
                    continue
                bb = pd.GetBoundingBox()
                rect(mm(bb.GetLeft()), mm(bb.GetTop()), mm(bb.GetRight()), mm(bb.GetBottom()))
        for t in self.b.GetTracks():
            if t.GetNetname() == net:
                continue
            if t.GetClass() == 'PCB_VIA':
                p = t.GetPosition()
                capsule(mm(p.x), mm(p.y), mm(p.x), mm(p.y), mm(t.GetWidth(pcbnew.F_Cu)) / 2 + inf)
            elif t.GetLayer() == layer:
                s, en = t.GetStart(), t.GetEnd()
                capsule(mm(s.x), mm(s.y), mm(en.x), mm(en.y), mm(t.GetWidth()) / 2 + inf)
        return blocked, x0, y0

    def route(self, a, b, layer, net, w, margin=4.0):
        x0 = max(self.bounds[0], min(a[0], b[0]) - margin)
        y0 = max(self.bounds[1], min(a[1], b[1]) - margin)
        x1 = min(self.bounds[2], max(a[0], b[0]) + margin)
        y1 = min(self.bounds[3], max(a[1], b[1]) + margin)
        blocked, gx, gy = self._grid((x0, y0, x1, y1), layer, net, w)
        ny, nx = blocked.shape

        def cell(p):
            return (int(round((p[1] - gy) / G)), int(round((p[0] - gx) / G)))

        s, g = cell(a), cell(b)
        for c in (s, g):
            if not (0 <= c[0] < ny and 0 <= c[1] < nx):
                return None
        # start/goal sit on their own pads; clear a small disc so the search can leave them
        for c in (s, g):
            r = int(math.ceil((w / 2 + 0.05) / G))
            blocked[max(0, c[0] - r):c[0] + r + 1, max(0, c[1] - r):c[1] + r + 1] = False
        steps = [(-1, 0, 1), (1, 0, 1), (0, -1, 1), (0, 1, 1), (-1, -1, 1.4142), (-1, 1, 1.4142), (1, -1, 1.4142), (1, 1, 1.4142)]
        h = lambda c: math.hypot(c[0] - g[0], c[1] - g[1])
        openq = [(h(s), 0.0, s, None)]
        came = {}
        cost = {s: 0.0}
        while openq:
            _, cst, c, par = heapq.heappop(openq)
            if c in came:
                continue
            came[c] = par
            if c == g:
                break
            for dy, dx, k in steps:
                n = (c[0] + dy, c[1] + dx)
                if not (0 <= n[0] < ny and 0 <= n[1] < nx) or blocked[n]:
                    continue
                turn = 0.0 if par is None or (c[0] - par[0], c[1] - par[1]) == (dy, dx) else 0.3
                nc = cst + k + turn
                if nc < cost.get(n, 1e9):
                    cost[n] = nc
                    heapq.heappush(openq, (nc + h(n), nc, n, c))
        if g not in came:
            return None
        path = []
        c = g
        while c is not None:
            path.append(c)
            c = came[c]
        path.reverse()
        # keep only the corners
        pts = [path[0]]
        for i in range(1, len(path) - 1):
            d1 = (path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1])
            d2 = (path[i + 1][0] - path[i][0], path[i + 1][1] - path[i][1])
            if d1 != d2:
                pts.append(path[i])
        pts.append(path[-1])
        out = [(gx + p[1] * G, gy + p[0] * G) for p in pts]
        out[0], out[-1] = a, b
        return out
