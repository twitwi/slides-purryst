
#import "slides-purryst/lib.typ": drag, div, source

#let placed-tag(..args) = [
  #drag(rbox: "-684|860|1551|366|35.7", div(
    ..if args.pos().len() == 0 {
      ("Some Tag",)
    } else {
      args.pos()
    },
    style: "background: var(--sp-accent); color: var(--sp-bg); font-weight: bold; text-align: center; padding: 0.5em 0em 10em;"
  ))
]
