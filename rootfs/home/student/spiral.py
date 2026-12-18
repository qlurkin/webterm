# spiral.py - turtle graphics: a turtle draws in a window
# Run it with: python spiral.py   (change the numbers and run it again!)
import turtle

t = turtle.Turtle()
t.speed(0)                 # 1 (slow) ... 10 (fast), 0: fastest
colors = ["red", "orange", "gold", "green", "blue", "purple"]
for i in range(120):
    t.pencolor(colors[i % len(colors)])
    t.forward(i * 2)
    t.left(59)
turtle.done()
